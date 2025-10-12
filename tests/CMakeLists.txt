cmake_minimum_required(VERSION 3.16)

# Qt Test is required either way
find_package(Qt6 6.5 REQUIRED COMPONENTS Test Core)

# Define the test target with or without Qt's helper macro
if(COMMAND qt_add_test)
  qt_add_test(tst_core
    SOURCES
      tst_core.cpp
  )
  target_link_libraries(tst_core PRIVATE Qt6::Test Qt6::Core)
else()
  add_executable(tst_core
    tst_core.cpp
  )
  target_link_libraries(tst_core PRIVATE Qt6::Test Qt6::Core)
  # Ensure CTest is enabled at the top level (add `include(CTest)` there).
  enable_testing()
  add_test(NAME tst_core COMMAND tst_core)
endif()
