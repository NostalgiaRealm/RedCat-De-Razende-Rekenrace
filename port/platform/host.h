/* What the platform layer asks of its host: host_web.js in the browser, host_native.c for tests in a terminal. */
#ifndef PORT_HOST_H
#define PORT_HOST_H

/* Files by name, without drive or directory, in any case. Saves come before the game's own files. */
int    host_file_size(const char *name);                            /* -1: there is none */
int    host_file_read(const char *name, int at, void *to, int n);   /* may wait for a download */
void   host_file_write(const char *name, const void *data, int n);
void   host_file_remove(const char *name);
int    host_file_find(const char *extension, int nth, char *name, int room);   /* the saves with it, by name */

double host_now(void);                  /* ms */
void   host_sleep(double ms);           /* the page has its turn */
void   host_frame(void);                /* until the display wants a new picture */
int    host_paused(void);
/* pictures as RGBA. view: the race's own picture, vw x vh, for x, y of the screen; NULL outside the race */
void   host_present(const unsigned *screen, int w, int h, const unsigned *view, int vw, int vh);
int    host_view_height(void);          /* how many pixels of the track the page has room for, 400 or more */

int    host_audio_queued(void);         /* bytes not played yet; -1: no sound device, or it does not run */
void   host_audio_play(const void *samples, int n, int rate, int channels);
void   host_audio_stop(void);
void   host_event(const char *what, int value);     /* for the page and the checks */
#endif
