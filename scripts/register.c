/* Registers the Blood addon with NativeScript's iOS runtime, which looks addons
   up by name instead of loading a library file. */
#include <stddef.h>
typedef void *(*napi_init)(void *env, void *exports);
typedef struct {
  int nm_version;
  unsigned nm_flags;
  const char *nm_filename;
  napi_init nm_register_func;
  const char *nm_modname;
  void *nm_priv;
  void *reserved[4];
} napi_module;
extern void *napi_register_module_v1(void *env, void *exports);
extern void napi_module_register(napi_module *mod);
static napi_module mod = {1, 0, ADDON_NAME, napi_register_module_v1, ADDON_NAME, NULL, {0}};
__attribute__((constructor)) static void register_addon(void) { napi_module_register(&mod); }
