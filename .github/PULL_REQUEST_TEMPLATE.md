Closes #<issue>

## Por qué
<!-- Problema que se resuelve; enlazar contexto del issue si hace falta -->

## Qué cambió
<!-- Decisiones clave, no una lista de archivos -->

## Cómo se probó
<!-- Comandos ejecutados, escenarios cubiertos -->

## Documentación
- [ ] Actualizada en este PR
- [ ] No aplica

## Migraciones
- [ ] Si este PR agrega una migración: `pnpm db:reset` pasa en local y la app funciona con ella.
- [ ] Si este PR agrega una migración: es compatible con el código desplegado y con los datos existentes. Se aplica en producción (`pnpm supabase db push --linked`) después de la aprobación y con el CI en verde, justo antes del merge. El aviso va al principio de la descripción.
- [ ] Si cambia RLS, policies, triggers o constraints: trae su test en `supabase/tests/` y `pnpm db:test` pasa.

## Cambios incompatibles
<!-- Ninguno, o notas de migración -->
