cmake_minimum_required(VERSION 3.16)

project(GravitySandbox VERSION 0.1 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(Qt6 REQUIRED COMPONENTS Quick)

qt_standard_project_setup(REQUIRES 6.8)

include(CTest)

qt_add_library(GravitySandboxCore STATIC
    src/BodiesModel.cpp
    src/Simulation.cpp
)

target_include_directories(GravitySandboxCore
    PUBLIC
        ${CMAKE_CURRENT_SOURCE_DIR}/include
)

target_link_libraries(GravitySandboxCore
    PUBLIC
        Qt6::Core
        Qt6::Gui
)

qt_add_executable(GravitySandboxApp
    src/main.cpp
)

qt_add_qml_module(GravitySandboxApp
    URI GravitySandbox
    VERSION 1.0
    QML_FILES
        qml/Main.qml
)

set_target_properties(GravitySandboxApp PROPERTIES
    MACOSX_BUNDLE_BUNDLE_VERSION ${PROJECT_VERSION}
    MACOSX_BUNDLE_SHORT_VERSION_STRING ${PROJECT_VERSION_MAJOR}.${PROJECT_VERSION_MINOR}
    MACOSX_BUNDLE TRUE
    WIN32_EXECUTABLE TRUE
)

target_link_libraries(GravitySandboxApp
    PRIVATE
        GravitySandboxCore
        Qt6::Quick
)

include(GNUInstallDirs)
install(TARGETS GravitySandboxApp
    BUNDLE DESTINATION .
    LIBRARY DESTINATION ${CMAKE_INSTALL_LIBDIR}
    RUNTIME DESTINATION ${CMAKE_INSTALL_BINDIR}
)

if(BUILD_TESTING)
    add_subdirectory(tests)
endif()
