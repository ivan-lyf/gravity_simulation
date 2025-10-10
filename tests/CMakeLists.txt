qt_add_test(GravitySandboxTests
    SOURCES
        test_simulation.cpp
)

target_link_libraries(GravitySandboxTests
    PRIVATE
        GravitySandboxCore
        Qt6::Test
)
