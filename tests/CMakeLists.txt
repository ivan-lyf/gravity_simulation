qt_add_test(tst_core
    SOURCES
        tst_core.cpp
)
target_link_libraries(tst_core PRIVATE Qt6::Test Qt6::Core)

if(NOT COMMAND qt_add_test)
    add_executable(tst_core tst_core.cpp)
    target_link_libraries(tst_core PRIVATE Qt6::Test Qt6::Core)
    add_test(NAME tst_core COMMAND tst_core)
endif()

# Optional more tests can be added with additional qt_add_test() calls.
