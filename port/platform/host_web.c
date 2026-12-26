/* The browser as host: every function of host.h goes to the object that source/engine/engine.js gives the module as
   Module.host. Waiting unwinds the C stack (Asyncify), so the page stays alive. */
#include <emscripten.h>

#include "host.h"

EM_JS(int, host_file_size, (const char *name), { return Module.host.size(UTF8ToString(name)); });

/* -2: not here yet */
EM_JS(int, read_now, (const char *name, int at, void *to, int n), {
    const bytes = Module.host.read(UTF8ToString(name), at, n);

    if (!bytes)
        return -2;
    HEAPU8.set(bytes, to);
    return bytes.length;
});
EM_ASYNC_JS(void, fetch_file, (const char *name, int at, int n), { await Module.host.fetch(UTF8ToString(name), at, n); });

int host_file_read(const char *name, int at, void *to, int n)
{
    int got;

    while ((got = read_now(name, at, to, n)) == -2)
        fetch_file(name, at, n);
    return got;
}

EM_JS(void, host_file_write, (const char *name, const void *data, int n), {
    Module.host.write(UTF8ToString(name), HEAPU8.slice(data, data + n));
});
EM_JS(void, host_file_remove, (const char *name), { Module.host.remove(UTF8ToString(name)); });
EM_JS(int, host_file_find, (const char *extension, int nth, char *name, int room), {
    const found = Module.host.find(UTF8ToString(extension), nth);

    if (!found || found.length >= room)
        return 0;
    for (let i = 0; i <= found.length; i++)
        HEAPU8[name + i] = i < found.length ? found.charCodeAt(i) : 0;
    return 1;
});

EM_JS(double, host_now, (void), { return performance.now(); });
EM_ASYNC_JS(void, host_sleep, (double ms), { await Module.host.sleep(ms); });
EM_ASYNC_JS(void, host_frame, (void), { await Module.host.frame(); });
EM_JS(int, host_paused, (void), { return Module.host.paused ? 1 : 0; });
EM_JS(void, host_present, (const unsigned *screen, int w, int h, const unsigned *view, int vw, int vh), {
    Module.host.present(HEAPU8, screen, w, h, view, vw, vh);
});
EM_JS(int, host_view_height, (void), { return Module.host.viewHeight(); });
EM_JS(int, host_audio_queued, (void), { return Module.host.audioQueued(); });
EM_JS(void, host_audio_play, (const void *samples, int n, int rate, int channels), {
    Module.host.audioPlay(HEAPU8.slice(samples, samples + n), rate, channels);
});
EM_JS(void, host_audio_stop, (void), { Module.host.audioStop(); });
EM_JS(void, host_event, (const char *what, int value), { Module.host.event(UTF8ToString(what), value); });
