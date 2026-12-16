// Exercise this exact AUv2 binary without relying on the host's plug-in index.
// This registration exists only in the test process.
#include <AudioToolbox/AudioToolbox.h>
#include <AudioUnit/AudioUnit.h>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <dlfcn.h>

static void check(OSStatus status, const char* action)
{
    if (status != noErr) {
        std::fprintf(stderr, "%s failed (%d)\n", action, int(status));
        std::exit(1);
    }
}

static OSStatus input(void*, AudioUnitRenderActionFlags*, const AudioTimeStamp* time,
                      UInt32, UInt32 count, AudioBufferList* audio)
{
    for (UInt32 i = 0; i < audio->mNumberBuffers; ++i) {
        auto& buffer = audio->mBuffers[i];
        if (!buffer.mData || buffer.mDataByteSize < count * sizeof(float)) return kAudio_ParamError;
        auto* samples = static_cast<float*>(buffer.mData);
        for (UInt32 n = 0; n < count; ++n)
            samples[n] = (n == 0 && time->mSampleTime == 0) ? 0.25f : 0.0f;
    }
    return noErr;
}

int main(int argc, char** argv)
{
    if (argc != 2) return 2;
    void* binary = dlopen(argv[1], RTLD_LOCAL | RTLD_NOW);
    if (!binary) { std::fprintf(stderr, "%s\n", dlerror()); return 3; }
    auto create = reinterpret_cast<AudioComponentFactoryFunction>(dlsym(binary, "GestaltAUFactory"));
    if (!create) { std::fprintf(stderr, "%s\n", dlerror()); return 4; }

    const AudioComponentDescription desc{kAudioUnitType_Effect, 'Gstf', 'Gest', 0, 0};
    const auto component = AudioComponentRegister(&desc, CFSTR("Gestalt Audio: Gestalt"), 0x0600, create);
    if (component == nullptr) return 5;
    AudioUnit unit = nullptr;
    check(AudioComponentInstanceNew(component, &unit), "Instantiate");
    constexpr UInt32 frames = 128;
    const AudioStreamBasicDescription format{
        48000, kAudioFormatLinearPCM, kAudioFormatFlagsNativeFloatPacked | kAudioFormatFlagIsNonInterleaved,
        4, 1, 4, 2, 32, 0
    };
    for (auto scope : {kAudioUnitScope_Output, kAudioUnitScope_Input})
        check(AudioUnitSetProperty(unit, kAudioUnitProperty_StreamFormat, scope, 0, &format, sizeof(format)), "Stereo");
    const AURenderCallbackStruct cb{input, nullptr};
    check(AudioUnitSetProperty(unit, kAudioUnitProperty_SetRenderCallback, kAudioUnitScope_Input, 0,
                               &cb, sizeof(cb)), "Input");
    check(AudioUnitInitialize(unit), "Initialize");

    alignas(AudioBufferList) unsigned char memory[sizeof(AudioBufferList) + sizeof(AudioBuffer)]{};
    auto* buffers = reinterpret_cast<AudioBufferList*>(memory);
    std::array<std::array<float, frames>, 2> samples{};
    float total = 0;
    for (int block = 0; block < 100; ++block) {
        buffers->mNumberBuffers = 2;
        for (int ch = 0; ch < 2; ++ch) {
            samples[ch].fill(0);
            buffers->mBuffers[ch] = {1, frames * UInt32(sizeof(float)), samples[ch].data()};
        }
        AudioTimeStamp time{};
        time.mSampleTime = block * frames;
        time.mFlags = kAudioTimeStampSampleTimeValid;
        AudioUnitRenderActionFlags flags = 0;
        check(AudioUnitRender(unit, &flags, &time, 0, frames, buffers), "Render");
        for (const auto& channel : samples) for (float value : channel) {
            if (!std::isfinite(value) || std::abs(value) > 2.0f) return 6;
            total += std::abs(value);
        }
    }
    check(AudioUnitUninitialize(unit), "Uninitialize");
    check(AudioComponentInstanceDispose(unit), "Dispose");
    if (!(total > 0.001f)) return 7;
    std::puts("PASS AUv2 factory, stereo 48 kHz, 128 samples, 100 blocks");
}
