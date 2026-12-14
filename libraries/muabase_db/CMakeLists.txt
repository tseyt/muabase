cmake_minimum_required(VERSION 3.16)
if(CMAKE_SOURCE_DIR STREQUAL CMAKE_CURRENT_SOURCE_DIR)
   project(muabase_db LANGUAGES CXX)
   set(CMAKE_CXX_STANDARD 20)
   set(CMAKE_CXX_STANDARD_REQUIRED ON)
   set(CMAKE_CXX_EXTENSIONS OFF)
   if(NOT DEFINED ROOT_BINARY_DIR)
      set(ROOT_BINARY_DIR ${CMAKE_BINARY_DIR})
   endif()
endif()

enable_testing()

find_package(Threads REQUIRED)
find_package(OpenSSL REQUIRED Crypto)

add_library(muabase_db
   src/sal.cpp
   src/cow_art.cpp
   src/dwal_engine.cpp
   src/merkleizer.cpp
   src/merkle_verify.cpp
   src/node_mode.cpp
   src/proof_json.cpp
   src/realtime_bus.cpp
   src/tx_session.cpp)
target_compile_features(muabase_db PUBLIC cxx_std_20)
target_include_directories(muabase_db PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/include)
target_link_libraries(muabase_db PUBLIC Threads::Threads OpenSSL::Crypto)

macro(muabase_db_register_test target_name)
   set_target_properties(${target_name} PROPERTIES RUNTIME_OUTPUT_DIRECTORY ${ROOT_BINARY_DIR})
   if(COMMAND native_test)
      native_test(${target_name})
   else()
      add_test(NAME ${target_name} COMMAND ${target_name})
   endif()
endmacro()

add_executable(muabase-db-sal-tests test/sal_bdd_tests.cpp)
target_link_libraries(muabase-db-sal-tests PUBLIC muabase_db)
muabase_db_register_test(muabase-db-sal-tests)

add_executable(muabase-db-art-tests test/cow_art_bdd_tests.cpp)
target_link_libraries(muabase-db-art-tests PUBLIC muabase_db)
muabase_db_register_test(muabase-db-art-tests)

add_executable(muabase-db-dwal-tests test/dwal_merkle_bdd_tests.cpp)
target_link_libraries(muabase-db-dwal-tests PUBLIC muabase_db)
muabase_db_register_test(muabase-db-dwal-tests)

add_executable(muabase-db-tx-tests test/tx_session_bdd_tests.cpp)
target_link_libraries(muabase-db-tx-tests PUBLIC muabase_db)
muabase_db_register_test(muabase-db-tx-tests)

add_executable(muabase-db-realtime-tests test/realtime_bus_bdd_tests.cpp)
target_link_libraries(muabase-db-realtime-tests PUBLIC muabase_db)
muabase_db_register_test(muabase-db-realtime-tests)

add_executable(muabase-db-node-mode-tests test/node_mode_bdd_tests.cpp)
target_link_libraries(muabase-db-node-mode-tests PUBLIC muabase_db)
muabase_db_register_test(muabase-db-node-mode-tests)

add_executable(muabase-proof-tool tools/muabase_proof_tool.cpp)
target_link_libraries(muabase-proof-tool PUBLIC muabase_db)
set_target_properties(muabase-proof-tool PROPERTIES RUNTIME_OUTPUT_DIRECTORY ${ROOT_BINARY_DIR})

option(MUABASE_DB_BUILD_BENCH "Build muabase_db storage benchmark" OFF)
if(MUABASE_DB_BUILD_BENCH)
   set(_bench_src "${CMAKE_CURRENT_SOURCE_DIR}/../../bench/muabase_db_bench.cpp")
   if(EXISTS "${_bench_src}")
      add_executable(muabase_db_bench "${_bench_src}")
      target_link_libraries(muabase_db_bench PUBLIC muabase_db)
      find_package(SQLite3 QUIET)
      if(SQLite3_FOUND)
         target_compile_definitions(muabase_db_bench PRIVATE WITH_SQLITE)
         target_link_libraries(muabase_db_bench PRIVATE SQLite::SQLite3)
      endif()
      set_target_properties(muabase_db_bench PROPERTIES RUNTIME_OUTPUT_DIRECTORY ${ROOT_BINARY_DIR})
   endif()

   set(_fanout_bench_src "${CMAKE_CURRENT_SOURCE_DIR}/../../bench/realtime_fanout_bench.cpp")
   if(EXISTS "${_fanout_bench_src}")
      add_executable(realtime_fanout_bench "${_fanout_bench_src}")
      target_link_libraries(realtime_fanout_bench PUBLIC muabase_db)
      set_target_properties(realtime_fanout_bench PROPERTIES RUNTIME_OUTPUT_DIRECTORY ${ROOT_BINARY_DIR})
   endif()
endif()
