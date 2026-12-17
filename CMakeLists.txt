cmake_minimum_required(VERSION 3.22)
project(Gestalt VERSION 0.7.0 LANGUAGES C CXX)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
option(ENGINE_ONLY "Build just the DSP test without any downloads" OFF)
enable_testing()
add_executable(EngineTest Tests/engine.cpp)
target_include_directories(EngineTest PRIVATE Source)
add_test(NAME Engine COMMAND EngineTest)
if(ENGINE_ONLY)
    return()
endif()
set(GESTALT_JUCE "" CACHE PATH "Optional path to a local JUCE 8.0.12 checkout")
if(GESTALT_JUCE)
    add_subdirectory("${GESTALT_JUCE}" JUCE)
else()
    include(FetchContent)
    FetchContent_Declare(JUCE GIT_REPOSITORY https://github.com/juce-framework/JUCE.git GIT_TAG 8.0.12 GIT_SHALLOW TRUE)
    FetchContent_MakeAvailable(JUCE)
endif()
set(formats VST3 Standalone)
if(APPLE)
    list(APPEND formats AU)
endif()
find_package(Python3 3.9 REQUIRED COMPONENTS Interpreter)
file(GLOB web_inputs CONFIGURE_DEPENDS Web/*.js Web/*.css Web/*.in)
set(page "${CMAKE_CURRENT_BINARY_DIR}/Gestalt.html")
add_custom_command(OUTPUT "${page}"
    COMMAND Python3::Interpreter "${CMAKE_CURRENT_SOURCE_DIR}/BuildTools/assemble.py" "${page}"
    DEPENDS ${web_inputs} BuildTools/assemble.py
    VERBATIM)
add_custom_target(GestaltController DEPENDS "${page}")
juce_add_binary_data(GestaltWeb SOURCES "${page}")
add_dependencies(GestaltWeb GestaltController)
set_target_properties(GestaltWeb PROPERTIES POSITION_INDEPENDENT_CODE TRUE)
juce_add_plugin(Gestalt
    COMPANY_NAME "Gestalt Audio"
    BUNDLE_ID "audio.gestalt.gesturefx"
    PLUGIN_MANUFACTURER_CODE Gest
    PLUGIN_CODE Gstf
    FORMATS ${formats}
    PRODUCT_NAME "Gestalt"
    MICROPHONE_PERMISSION_ENABLED TRUE
    MICROPHONE_PERMISSION_TEXT "Gestalt processes live audio when you enable a hardware input."
    IS_SYNTH FALSE
    NEEDS_MIDI_INPUT FALSE
    NEEDS_MIDI_OUTPUT FALSE
    IS_MIDI_EFFECT FALSE
    COPY_PLUGIN_AFTER_BUILD FALSE
    AU_MAIN_TYPE kAudioUnitType_Effect
    VST3_CATEGORIES Fx Modulation)
target_sources(Gestalt PRIVATE Source/Gestalt.cpp Source/Engine.h Source/Processor.h Source/Bridge.h)
target_compile_definitions(Gestalt PUBLIC JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 JUCE_VST3_CAN_REPLACE_VST2=0)
target_link_libraries(Gestalt PRIVATE GestaltWeb juce::juce_audio_utils juce::juce_audio_processors juce::juce_gui_basics PUBLIC juce::juce_recommended_config_flags)
juce_add_console_app(BridgeTest PRODUCT_NAME "Gestalt Bridge Test")
target_sources(BridgeTest PRIVATE Tests/bridge.cpp)
target_include_directories(BridgeTest PRIVATE Source)
target_compile_definitions(BridgeTest PRIVATE JUCE_USE_CURL=0)
target_link_libraries(BridgeTest PRIVATE GestaltWeb juce::juce_core)
add_test(NAME Bridge COMMAND BridgeTest)

option(TEST_VST3_HOST "Load and exercise the built VST3" ON)
if(TEST_VST3_HOST)
    juce_add_console_app(VstHostTest PRODUCT_NAME "Gestalt VST3 Test Host")
    target_sources(VstHostTest PRIVATE Tests/host.cpp)
    target_compile_definitions(VstHostTest PRIVATE JUCE_USE_CURL=0 JUCE_PLUGINHOST_VST3=1)
    target_link_libraries(VstHostTest PRIVATE juce::juce_audio_processors_headless)
    add_test(NAME VST3Host COMMAND VstHostTest
        "${CMAKE_CURRENT_BINARY_DIR}/Gestalt_artefacts/$<CONFIG>/VST3/Gestalt.vst3")
endif()
