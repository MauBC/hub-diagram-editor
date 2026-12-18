# Hub Diagram Editor

**AutomationHub-TEST** es una prueba de concepto de un editor web para diagramas BPMN 2.0. Usa Angular, TypeScript y bpmn-js para crear, editar, validar y exportar procesos en el navegador. Incluye un catálogo ficticio que permite asociar automatizaciones a actividades, eventos, compuertas y referencias de datos.

El **modo edición** permite modificar el proceso y sus asociaciones con deshacer y rehacer. El **modo vista** usa un visor de solo lectura y abre una ficha informativa al pulsar una figura con automatización. El editor conserva el identificador de la automatización dentro del BPMN y consulta el resto de sus datos en el catálogo local.

## Inicio rápido

**Requisitos** — Git, npm y Node.js 22.12+ en la rama 22. El proyecto se probó con Node.js 22.14 y npm 10.9. Python 3.10+ se usa para las herramientas auxiliares y las pruebas Python y privadas. [Compatibilidad de Angular](https://angular.dev/reference/versions)

Desde PowerShell, después de publicar el proyecto:

```powershell
git clone https://github.com/MauBC/hub-diagram-editor.git
Set-Location hub-diagram-editor
npm ci
npm start
```

Si ya tienes el proyecto descargado, ejecuta `npm ci` y `npm start` desde su raíz. Abre [http://127.0.0.1:4200/](http://127.0.0.1:4200/). Usa Ctrl+C para detener el servidor.

## Cómo probar el modal con el ejemplo incluido

1. En **Modo edición**, selecciona la tarea **Revisar solicitud** del diagrama inicial.
2. En **Propiedades → Automatización asociada**, busca y selecciona **Extracción de documentos PDF** y pulsa **Asociar**.
3. Cambia a **Modo vista** y pulsa la figura con el rayo verde o su entrada en **Automatizaciones del proceso**.
4. Para probar la persistencia, vuelve a **Modo edición**, pulsa **Exportar BPMN** y reimporta el archivo descargado.

También puedes abrir el [BPMN sintético de pruebas](tests/fixtures/minimo.bpmn) desde **Importar**. El importador admite BPMN 2.0 con información gráfica BPMN DI. Para llevar un `.bpm` nativo de Bizagi al editor, primero expórtalo a BPMN 2.0 desde Bizagi Modeler. La conservación de la extensión de automatización al volver a exportar en Bizagi sigue pendiente de validación.

## Comandos útiles

| Comando | Qué hace |
| --- | --- |
| `npm ci` | Instala las versiones fijadas en el lockfile. |
| `npm start` | Sirve el editor localmente en el puerto `4200`. |
| `npm run build` | Compila el frontend estático en `dist/automationhub-test/browser/`. |
| `npm run test:types` | Comprueba los tipos de las pruebas TypeScript. |
| `npx playwright install chromium --only-shell --no-remove` | Instala Chromium para las pruebas y conserva los navegadores de otras versiones. |
| `npx playwright test --project=public` | Ejecuta los escenarios de navegador con datos sintéticos. |
| `npm test` | Ejecuta todos los proyectos Playwright. |
| `python -m unittest discover -s tests -p test_tools.py` | Ejecuta las pruebas unitarias de las herramientas Python. |

Playwright levanta su propio servidor en el puerto `4210`. El proyecto `public` funciona desde un clon limpio. Los casos del proyecto `private` esperan las muestras empresariales originales. Se omiten cuando faltan. Si hay varios archivos de un tipo en `Modelos/`, puedes indicar el archivo correcto con `AUTOMATIONHUB_PRIVATE_BPMN` o `AUTOMATIONHUB_PRIVATE_BPM`. Para usar otro ejecutable Python, configura `AUTOMATIONHUB_PYTHON`.

Para comparar dos archivos BPMN:

```powershell
python tools/compare_bpmn.py '.\tests\fixtures\minimo.bpmn' '.\tests\fixtures\minimo.bpmn'
```

`compare_bpmn.py` revisa estructura, referencias y geometría. Devuelve 0 si coinciden, 1 si encuentra diferencias y 2 si falla la comparación. Puedes declarar un cambio previsto con `--expect-name ID "Nombre nuevo"` o `--expect-automation ID CODIGO`. Para inspeccionar un `.bpm` local usa `python tools/inspect_bizagi.py ruta-al-modelo.bpm --summary`.

## Estructura

| Ruta | Contenido |
| --- | --- |
| `frontend/src/app/features/modeler/` | Editor Angular, ciclo de vida de bpmn-js, reglas y catálogo. |
| `tests/e2e/` | Escenarios Playwright de edición, visor, modal y exportación. |
| `tests/fixtures/` | Modelos sintéticos versionados. |
| `tools/` | Comparación BPMN e inspección de archivos Bizagi. |

Consulta la [guía de evolución](GUIA_EVOLUCION.md) para ver qué archivos tocar al agregar funcionalidades, las dificultades observadas y las opciones de integración con Angular, React, .NET y FastAPI. El [contexto técnico](PROJECT_CONTEXT.md) documenta la arquitectura de la PoC.

## Primera publicación en GitHub

Publica el código, el lockfile, la documentación pública y los ejemplos sintéticos. El `.gitignore` excluye los modelos empresariales, las salidas de pruebas y compilación, los informes locales y los archivos de entorno. Solo se admiten modelos BPMN de prueba en `tests/fixtures/`.

Desde la raíz del proyecto, revisa el remoto y el índice antes del primer commit:

```powershell
git remote -v
git status --short --ignored
git add .gitignore README.md GUIA_EVOLUCION.md PROJECT_CONTEXT.md angular.json package.json package-lock.json playwright.config.ts tsconfig.json frontend tests tools
git diff --cached --check
git diff --cached --name-only
```

Si todavía falta configurar el remoto, usa `git remote add origin https://github.com/MauBC/hub-diagram-editor.git`. Si quieres mantener privado el correo del autor, configura el correo `noreply` de tu cuenta en este repositorio antes de crear el commit. [Correo de autor de GitHub](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address)

Una vez revisados los archivos:

```powershell
git commit -m "Initial commit"
git branch -M main
git push -u origin main
```

Publicar en GitHub comparte el código. Servir el frontend compilado requiere un hosting aparte. [Guía de GitHub para subir código local](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)

## Licencias

El código propio del proyecto todavía carece de una licencia explícita. Si quieres conceder permiso de reutilización, define una licencia del proyecto antes de presentarlo como código abierto. bpmn-js tiene su propia licencia. Al distribuir el editor, conserva sus avisos y la marca visible de bpmn.io en el lienzo. [Licenciar un repositorio](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository) · [Licencia de bpmn-js](https://github.com/bpmn-io/bpmn-js/blob/develop/LICENSE)
