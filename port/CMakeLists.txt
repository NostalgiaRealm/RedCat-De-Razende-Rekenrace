# The programs of both editions, each as a WebAssembly module of its own (or natively, for tests in a terminal).
# The source is the decompilation's, untouched: it is copied to the build folder, port/patches/ is put on it, and
# port/platform/ stands in for DOS. original-game-decompiled/rrrm/ is the German edition's own menu.
#   tools/build-engine.sh          all of it with Emscripten
#   tools/build-engine.sh native   the same for this computer: build/native/<edition>/<program>
cmake_minimum_required(VERSION 3.20)
project(redcat C)

if(NOT CMAKE_BUILD_TYPE)
  set(CMAKE_BUILD_TYPE Release)
endif()

set(DECOMP ${CMAKE_CURRENT_SOURCE_DIR}/../original-game-decompiled/redcat-rrr)
set(RRRM ${CMAKE_CURRENT_SOURCE_DIR}/../original-game-decompiled/rrrm)
set(ORIG ${DECOMP}/port/orig)           # the decompilation's own stand-ins that serve here as they are
set(SRC ${CMAKE_BINARY_DIR}/src)

# ---- the patched copy ----
file(GLOB PATCHES CONFIGURE_DEPENDS ${CMAKE_CURRENT_SOURCE_DIR}/patches/*.patch)
list(SORT PATCHES)
file(GLOB_RECURSE DECOMP_SOURCES ${DECOMP}/src/*.[ch])
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS ${PATCHES} ${DECOMP_SOURCES})
file(REMOVE_RECURSE ${SRC}.new)
file(COPY ${DECOMP}/src/ DESTINATION ${SRC}.new FILES_MATCHING PATTERN "*.[ch]")
foreach(patch ${PATCHES})
  execute_process(COMMAND patch -p1 --no-backup-if-mismatch --fuzz=0 -s -i ${patch} WORKING_DIRECTORY ${SRC}.new
    RESULT_VARIABLE failed)
  if(failed)
    message(FATAL_ERROR "${patch} does not fit")
  endif()
endforeach()
file(GLOB_RECURSE PATCHED RELATIVE ${SRC}.new ${SRC}.new/*.[ch])
foreach(file ${PATCHED})                # only what changed, so that little is compiled again
  configure_file(${SRC}.new/${file} ${SRC}/${file} COPYONLY)
endforeach()
file(REMOVE_RECURSE ${SRC}.new)

# ---- how 1996's C is compiled ----
# char is unsigned in Watcom C, and the matched code leans on 1996's rules throughout
set(OLD_C --include=${ORIG}/watcom.h --include=${CMAKE_CURRENT_SOURCE_DIR}/platform/original.h -std=gnu89 -funsigned-char -fno-strict-aliasing -fwrapv -fno-builtin
  -U_FORTIFY_SOURCE -w -Wno-int-conversion -Wno-incompatible-pointer-types -Wno-return-mismatch
 )
if(NOT EMSCRIPTEN)
  list(APPEND OLD_C -g)
endif()

set(LIBRARY beep dma6 easy fileio filepath int9v2 mouse pal rcascii rcbutton rcimgret rcobj rcpcx rctools sfileio sndbuf stdlib)
list(TRANSFORM LIBRARY REPLACE "(.+)" "${SRC}/lib/\\1.c")
set(FILMS ${SRC}/lib/smacker.c)
set(FORMS ${SRC}/lib/form/cl2.c ${SRC}/lib/form/fm2.c ${SRC}/lib/form/stredit.c)

function(files out folder)
  set(list "")
  foreach(name ${ARGN})
    list(APPEND list ${folder}/${name}.c)
  endforeach()
  set(${out} ${list} PARENT_SCOPE)
endfunction()
files(INTRO ${SRC}/intro main)
files(REKEN ${SRC}/reken main infio gfx module1 module2 module3 module4 menuanim logic somdata invoer)
files(RRRMENU ${SRC}/rrrmenu main menu menuanim infio rapport somdata naam hiscore)
files(RACE ${SRC} main ai bull crashbull crashmuis drive guard heap hiscore hud init map muis new2io objects order
  raceanim racer rrr rrrio shade shadeobj shadeobj2 tick)
files(MENU_DE ${RRRM} main graphics text font sndman sound fileio menuanim control optie gameinfo infio slot score req
  help m_main m_start m_score m_bedien m_opties data)

if(EMSCRIPTEN)
  set(HOST platform/host_web.c)
else()
  set(HOST platform/host_native.c)
endif()

option(SANITIZE "native: stop at a wrong use of memory" OFF)
if(SANITIZE)
  add_compile_options(-fsanitize=address)
  add_link_options(-fsanitize=address)
endif()

# program(<name> <edition> <main returns> <steps a second> SOURCES ... DEFINES ... FOLDERS ...)
function(program name edition returns fps)
  cmake_parse_arguments(P "" "" "SOURCES;DEFINES;FOLDERS" ${ARGN})
  set(target ${name}_${edition})
  set(define ${P_DEFINES} main=${name}_main)
  if(edition STREQUAL de)
    list(APPEND define EDITION_DE)
  endif()
  add_library(${target}_game OBJECT ${P_SOURCES} ${ORIG}/asm.c)
  target_include_directories(${target}_game PRIVATE ${ORIG}/include ${ORIG} ${P_FOLDERS} platform race)
  target_compile_definitions(${target}_game PRIVATE ${define})
  target_compile_options(${target}_game PRIVATE ${OLD_C})
  string(TOUPPER ${name} upper)
  add_executable(${target} platform/start.c platform/pc.c platform/files.c ${HOST} ${ORIG}/smack.c
    ${DECOMP}/port/src/smacker.c $<TARGET_OBJECTS:${target}_game>)
  target_compile_definitions(${target} PRIVATE ORIGINAL_NAME="${upper}" ORIGINAL_MAIN=${name}_main
    ORIGINAL_RETURNS=${returns} ORIGINAL_FPS=${fps})
  target_include_directories(${target} PRIVATE ${ORIG} platform)
  set_target_properties(${target} PROPERTIES OUTPUT_NAME ${name}
    RUNTIME_OUTPUT_DIRECTORY ${CMAKE_BINARY_DIR}/${edition})
  if(EMSCRIPTEN)
    target_link_options(${target} PRIVATE -sASYNCIFY -sASYNCIFY_STACK_SIZE=65536 -sALLOW_MEMORY_GROWTH=1
      -sINITIAL_MEMORY=33554432 -sMODULARIZE -sEXPORT_ES6 -sENVIRONMENT=web,worker -sEXIT_RUNTIME=1 -sINVOKE_RUN=0
      -sFILESYSTEM=0 -sEXPORTED_RUNTIME_METHODS=callMain,UTF8ToString,HEAPU8 -sINCOMING_MODULE_JS_API=print,printErr,onExit,onAbort,instantiateWasm,locateFile
      -sSTACK_SIZE=1048576 -Wl,--fatal-warnings)
  else()
    target_link_libraries(${target} PRIVATE m)
  endif()
endfunction()

set_source_files_properties(${SRC}/lib/dma6.c ${SRC}/lib/int9v2.c PROPERTIES COMPILE_DEFINITIONS RC_HARDWARE)
# smacker.c's palette is rcpcx.c's under another name; in the race it is the other way round and both hold
set_source_files_properties(${SRC}/lib/smacker.c PROPERTIES COMPILE_DEFINITIONS palette=xvga_lib_pal)
# pc.c has SMACKNEXTFRAME, to know that a film runs
set_source_files_properties(${ORIG}/smack.c PROPERTIES COMPILE_DEFINITIONS SMACKNEXTFRAME=film_next_frame)
# rctools.c has these two as well
set_source_files_properties(${SRC}/lib/form/fm2.c PROPERTIES COMPILE_DEFINITIONS
  "calc_word_length=fm_word_length;calc_space_length=fm_space_length")

foreach(edition nl de)
  program(intro ${edition} int 0 SOURCES ${INTRO} ${LIBRARY} ${FILMS} ${ORIG}/intro_data.c
    DEFINES REKEN INTRO FOLDERS ${SRC}/intro)
  program(reken ${edition} void 0 SOURCES ${REKEN} ${LIBRARY} reken/state.c DEFINES REKEN FOLDERS ${SRC}/reken)
  program(rrr ${edition} int 30 SOURCES ${RACE} ${LIBRARY} ${FILMS} ${ORIG}/rrr_data.c race/view.c
    DEFINES xvga_lib_pal=palette RACE FOLDERS ${SRC})
endforeach()
program(rrrmenu nl int 0 SOURCES ${RRRMENU} ${LIBRARY} ${FILMS} ${FORMS} ${ORIG}/rrrmenu_data.c
  DEFINES REKEN RRRMENU FOLDERS ${SRC}/rrrmenu ${SRC}/lib/form)
program(rrrm de int 0 SOURCES ${MENU_DE} ${LIBRARY} ${FILMS} ${FORMS} rrrm_data.c
  DEFINES REKEN RRRMENU RRRM FOLDERS ${RRRM} ${SRC}/rrrmenu ${SRC}/lib/form)

# ---- the race against RRR.EXE's own machine code: tools/check-race.sh ----
if(NOT EMSCRIPTEN)
  add_library(race_trace_log OBJECT EXCLUDE_FROM_ALL ${ORIG}/race_trace.c)
  target_include_directories(race_trace_log PRIVATE ${ORIG}/include ${ORIG} ${SRC})
  target_compile_options(race_trace_log PRIVATE ${OLD_C})
  add_executable(race_trace EXCLUDE_FROM_ALL platform/start.c platform/pc.c platform/files.c ${HOST} ${ORIG}/smack.c
    ${DECOMP}/port/src/smacker.c $<TARGET_OBJECTS:race_trace_log> $<TARGET_OBJECTS:rrr_nl_game>)
  target_compile_definitions(race_trace PRIVATE ORIGINAL_NAME="RRR" ORIGINAL_MAIN=rrr_main ORIGINAL_RETURNS=int ORIGINAL_FPS=30
    RACE_TRACE)
  target_include_directories(race_trace PRIVATE ${ORIG} platform)
  foreach(f malloc fg_vbpaste fg_setdacs main_sound_init play_sound_fx dos_track_busyp stop_track_fx
      buffer_play_smack_sound_xy dos_exit)
    target_link_options(race_trace PRIVATE -Wl,--wrap=${f})
  endforeach()
  target_link_libraries(race_trace PRIVATE m)
endif()
