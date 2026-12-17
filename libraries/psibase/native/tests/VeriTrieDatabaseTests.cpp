#include <catch2/catch_all.hpp>

#include <psibase/Socket.hpp>
#include <psibase/db.hpp>
#include <veritrie/detail/temp_dir.hpp>

#include <cstring>
#include <span>
#include <string>
#include <string_view>

using namespace psibase;

namespace
{
   psio::input_stream to_stream(std::string_view s)
   {
      return {s.data(), s.size()};
   }

   std::string from_stream(psio::input_stream s)
   {
      return {s.pos, static_cast<std::size_t>(s.remaining())};
   }

   Checksum256 make_block_id(uint32_t block_num)
   {
      Checksum256 id{};
      id[0] = static_cast<uint8_t>((block_num >> 24) & 0xff);
      id[1] = static_cast<uint8_t>((block_num >> 16) & 0xff);
      id[2] = static_cast<uint8_t>((block_num >> 8) & 0xff);
      id[3] = static_cast<uint8_t>(block_num & 0xff);
      return id;
   }
}  // namespace

TEST_CASE("SharedDatabase nested Delta sessions, rollback, and reopen persistence")
{
   veritrie::detail::ScopedTempDir dir{"psibase_veritrie_nested"};
   veritrie::StoreConfig           cfg{.segment_bytes = 256 * 1024, .sync = veritrie::SyncPolicy::Flush};

   {
      SharedDatabase shared{dir.path, cfg, veritrie::OpenMode::Create};
      auto           writer = shared.createWriter();
      Database       db{shared, shared.getHead()};

      auto block = db.startWrite(writer);
      {
         auto tx1 = db.startWrite(writer);
         db.kvPutRaw(DbId::service, to_stream("acct/alice"), to_stream("v1"));
         {
            auto sub1 = db.startWrite(writer);
            db.kvPutRaw(DbId::service, to_stream("acct/bob"), to_stream("v1-bob"));
            sub1.commit();
         }
         {
            auto sub2 = db.startWrite(writer);
            db.kvPutRaw(DbId::service, to_stream("acct/charlie"), to_stream("aborted"));
         }
         // sub2 destructor aborts charlie; keep tx1 aborted at outer boundary too:
         CHECK(from_stream(*db.kvGetRaw(DbId::service, to_stream("acct/bob"))) == "v1-bob");
         CHECK(!db.kvGetRaw(DbId::service, to_stream("acct/charlie")).has_value());
      }
      // tx1 rolled back completely
      CHECK(!db.kvGetRaw(DbId::service, to_stream("acct/alice")).has_value());
      CHECK(!db.kvGetRaw(DbId::service, to_stream("acct/bob")).has_value());

      {
         auto tx2 = db.startWrite(writer);
         db.kvPutRaw(DbId::service, to_stream("acct/alice"), to_stream("committed-alice"));
         {
            auto sub = db.startWrite(writer);
            db.kvPutRaw(DbId::service, to_stream("acct/bob"), to_stream("committed-bob"));
            sub.commit();
         }
         tx2.commit();
      }

      // Check getModifiedRevision snapshot isolation while uncommitted writes sit in pending Delta
      auto mod_snap = db.getModifiedRevision();
      db.kvPutRaw(DbId::service, to_stream("acct/dave"), to_stream("after-snap"));

      Database snap_reader{shared, mod_snap};
      {
         auto rs = snap_reader.startRead();
         CHECK(from_stream(*snap_reader.kvGetRaw(DbId::service, to_stream("acct/alice"))) ==
               "committed-alice");
         CHECK(!snap_reader.kvGetRaw(DbId::service, to_stream("acct/dave")).has_value());
      }

      auto rev = block.writeRevision(make_block_id(1));
      shared.setHead(*writer, rev);
   }

   // Reopen ReadOnly & ReadWrite
   {
      SharedDatabase ro{dir.path, cfg, veritrie::OpenMode::ReadOnly};
      Database       db{ro, ro.getHead()};
      auto           rs = db.startRead();
      CHECK(from_stream(*db.kvGetRaw(DbId::service, to_stream("acct/alice"))) ==
            "committed-alice");
      CHECK(from_stream(*db.kvGetRaw(DbId::service, to_stream("acct/bob"))) == "committed-bob");
      CHECK(from_stream(*db.kvGetRaw(DbId::service, to_stream("acct/dave"))) == "after-snap");
   }
}

TEST_CASE("Merged base+Delta cursors handle inserts, overwrites, tombstones, and matchKeySize")
{
   veritrie::detail::ScopedTempDir dir{"psibase_veritrie_cursors"};
   SharedDatabase shared{dir.path, veritrie::StoreConfig{.segment_bytes = 256 * 1024},
                         veritrie::OpenMode::Temporary};
   auto           writer = shared.createWriter();
   Database       db{shared, shared.getHead()};

   // Block 1 commits base entries
   {
      auto b1 = db.startWrite(writer);
      db.kvPutRaw(DbId::service, to_stream("k/01"), to_stream("base-1"));
      db.kvPutRaw(DbId::service, to_stream("k/03"), to_stream("base-3"));
      db.kvPutRaw(DbId::service, to_stream("k/05"), to_stream("base-5"));
      db.kvPutRaw(DbId::service, to_stream("z/99"), to_stream("other-prefix"));
      shared.setHead(*writer, b1.writeRevision(make_block_id(1)));
   }

   // Block 2 mutates via pending Delta
   auto b2 = db.startWrite(writer);
   db.kvRemoveRaw(DbId::service, to_stream("k/01"));
   db.kvPutRaw(DbId::service, to_stream("k/02"), to_stream("delta-2"));
   db.kvPutRaw(DbId::service, to_stream("k/03"), to_stream("delta-3"));
   db.kvRemoveRaw(DbId::service, to_stream("k/05"));

   auto ge = db.kvGreaterEqualRaw(DbId::service, to_stream("k/00"), 2);
   REQUIRE(ge.has_value());
   CHECK(from_stream(ge->key) == "k/02");
   CHECK(from_stream(ge->value) == "delta-2");

   auto ge_end = db.kvGreaterEqualRaw(DbId::service, to_stream("k/04"), 2);
   CHECK(!ge_end.has_value());

   auto lt = db.kvLessThanRaw(DbId::service, to_stream("k/99"), 2);
   REQUIRE(lt.has_value());
   CHECK(from_stream(lt->key) == "k/03");
   CHECK(from_stream(lt->value) == "delta-3");

   auto mx = db.kvMaxRaw(DbId::service, to_stream("k/"));
   REQUIRE(mx.has_value());
   CHECK(from_stream(mx->key) == "k/03");
   CHECK(from_stream(mx->value) == "delta-3");
}

TEST_CASE("Subjective optimistic commit detects range conflicts and splices disjoint writes")
{
   veritrie::detail::ScopedTempDir dir{"psibase_veritrie_subjective"};
   SharedDatabase shared{dir.path, veritrie::StoreConfig{.segment_bytes = 256 * 1024},
                         veritrie::OpenMode::Temporary};
   auto           writer1 = shared.createWriter();
   auto           writer2 = shared.createWriter();

   Sockets            sockets{shared};
   SocketAutoCloseSet closing;

   Database db1{shared, shared.getHead()};
   Database db2{shared, shared.getHead()};

   auto w1 = db1.startWrite(writer1);
   auto w2 = db2.startWrite(writer2);

   // Seed key "s/conflict"
   shared.kvPutSubjective(*writer1, DbId::subjective, std::string_view{"s/conflict"},
                          std::string_view{"v0"});

   db1.checkoutSubjective();
   db2.checkoutSubjective();

   // Both read "s/conflict"
   CHECK(from_stream(*db1.kvGetRaw(DbId::subjective, to_stream("s/conflict"))) == "v0");
   CHECK(from_stream(*db2.kvGetRaw(DbId::subjective, to_stream("s/conflict"))) == "v0");

   // db2 writes and commits first
   db2.kvPutRaw(DbId::subjective, to_stream("s/conflict"), to_stream("v2"));
   CHECK(db2.commitSubjective(sockets, closing));

   // db1 attempts to commit its conflicting write -> rejected and rolled back
   db1.kvPutRaw(DbId::subjective, to_stream("s/conflict"), to_stream("v1"));
   CHECK(!db1.commitSubjective(sockets, closing));

   // Now db1 retries cleanly after re-reading updated state on a disjoint key
   CHECK(from_stream(*db1.kvGetRaw(DbId::subjective, to_stream("s/conflict"))) == "v2");
   db1.kvPutRaw(DbId::subjective, to_stream("s/disjoint"), to_stream("ok"));
   CHECK(db1.commitSubjective(sockets, closing));

   CHECK(shared.kvGetSubjective(*writer1, DbId::subjective, std::string_view{"s/conflict"}) ==
         std::vector<char>{'v', '2'});
   CHECK(shared.kvGetSubjective(*writer1, DbId::subjective, std::string_view{"s/disjoint"}) ==
         std::vector<char>{'o', 'k'});
}

TEST_CASE("SharedDatabase::clone preserves independent head and removeRevisions prunes stale forks")
{
   veritrie::detail::ScopedTempDir dir{"psibase_veritrie_clone_prune"};
   SharedDatabase shared{dir.path, veritrie::StoreConfig{.segment_bytes = 256 * 1024},
                         veritrie::OpenMode::Temporary};
   auto           writer = shared.createWriter();
   Database       db{shared, shared.getHead()};

   // Write block 1 and block 2
   {
      auto b1 = db.startWrite(writer);
      db.kvPutRaw(DbId::service, to_stream("k"), to_stream("v1"));
      auto r1 = b1.writeRevision(make_block_id(1));
      shared.setHead(*writer, r1);
   }
   Checksum256 id2 = make_block_id(2);
   {
      auto b2 = db.startWrite(writer);
      db.kvPutRaw(DbId::service, to_stream("k"), to_stream("v2"));
      auto r2 = b2.writeRevision(id2);
      shared.setHead(*writer, r2);
   }

   auto forked = shared.clone();
   auto f_head = forked.getHead();
   Database fdb{forked, f_head};
   {
      auto rs = fdb.startRead();
      CHECK(from_stream(*fdb.kvGetRaw(DbId::service, to_stream("k"))) == "v2");
   }

   shared.removeRevisions(*writer, id2);
   CHECK(shared.getRevision(*writer, make_block_id(1)) == nullptr);
   CHECK(shared.getRevision(*writer, id2) != nullptr);
}
