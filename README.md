# MaxEnergy

Primera versión web en español para controlar consumos y planes de **electricidad, combustibles, lubricantes, agua y gas licuado**, por unidad organizativa.

> **Estado: prototipo funcional local, no sistema certificado.** Las exportaciones son reportes internos `.xlsx`. Todavía NO reproduce los modelos oficiales 5073, CDA-001/CDA-002 ni la Bitácora ONURE. No debe usarse para presentar esos modelos a las autoridades.

## Abrir por enlace y publicar

La aplicación se compila como sitio estático y puede abrirse mediante HTTPS, sin instalar nada en el dispositivo del usuario. Los archivos usan rutas relativas para funcionar también en un subdirectorio como `/MaxEnergy/`.

Para servir la compilación localmente:

```bash
npm ci
npm run build
npm run preview -- --port 4173
```

El enlace de vista previa de Arena es temporal: depende de que el entorno y el proceso permanezcan activos. No es un alojamiento permanente. Los datos del navegador se asocian al dominio; para cambiar de la vista previa a otro enlace, descarga y restaura un respaldo JSON.

### Publicación permanente en GitHub Pages

Se incluye `.github/workflows/deploy-pages.yml`. Comprueba formato, ejecuta pruebas, compila y publica `dist/`. Se dispara al enviar cambios a `main` o a la rama de trabajo actual; no sube datos locales del navegador.

1. Publica estos cambios en el repositorio desde la rama de trabajo (mediante un push o una solicitud de cambios hacia `main`).
2. Un administrador debe abrir [Settings → Pages](https://github.com/Chainff17/MaxEnergy/settings/pages) y seleccionar **GitHub Actions** como origen. La conexión de esta sesión respondió `403 Resource not accessible by integration` al intentar activar Pages; no se ha habilitado ni publicado automáticamente.
3. Con Pages habilitado, envía los cambios para disparar el flujo. Si ya existe una ejecución fallida, vuelve a ejecutarla desde **Actions → Publicar MaxEnergy**. Si el flujo ya está en `main`, también puedes iniciarlo manualmente con **Run workflow**.
4. Revisa que el trabajo **Publicar sitio** termine correctamente. El flujo mostrará el enlace definitivo. La dirección prevista con la configuración predeterminada es `https://chainff17.github.io/MaxEnergy/`, pero no debe considerarse activa hasta confirmar el despliegue.

No se necesita configurar Supabase para publicar esta versión. Publicar la interfaz **no convierte el almacenamiento local en una base de datos compartida** ni habilita usuarios y contraseñas.

## Iniciar

Requisitos: Node.js 22 y npm.

```bash
npm ci
npm run dev -- --port 5173
```

Abre la vista previa de la aplicación. El servidor escucha en `0.0.0.0` y permite los hosts de vista previa `*.e2b.app`. No necesita claves, variables de entorno ni servicios externos para funcionar.

```bash
npm run build          # comprobación TypeScript + compilación estática a dist/
npm test               # pruebas de validación y cálculo
npm run format:check   # formato del código
npm audit              # revisión de dependencias
```

Prueba de navegador (con el servidor de desarrollo en ejecución, Linux x64):

```bash
npm run test:e2e
# Opcional: TEST_URL=http://localhost:otro-puerto npm run test:e2e
```

El navegador de pruebas se obtiene desde npm con `@sparticuz/chromium`, sin descargarlo desde la CDN de Playwright. La prueba extrae sus bibliotecas NSS empaquetadas a un directorio temporal. Las capturas y el Excel temporal van a `.arena/`, excluido de Git. Chromium serverless se usa solamente en pruebas, no en la aplicación.

## Qué puedes hacer

- Explorar una demostración con tres unidades, cinco recursos y planes para el mes actual. Los datos están identificados como ficticios en pantalla y en Excel.
- Crear unidades con código único, ubicación y responsable.
- Registrar fecha, unidad, recurso, cantidad, importe CUP, documento de respaldo y observaciones.
- Consultar, buscar y eliminar consumos con confirmación.
- Definir o reemplazar un plan por mes, recurso y unidad.
- Comparar consumo y plan, filtrar por unidad/período y visualizar la electricidad por día.
- Exportar todos los recursos o uno concreto a un libro Excel con hojas **Información, Resumen, Registros, Planes y Unidades**. Los filtros de período/unidad/recurso se aplican a consumos y planes; el directorio respeta la unidad seleccionada.
- Descargar un respaldo JSON y restaurarlo con validación de esquema, relaciones, duplicados, fechas y cantidades.
- Consultar referencias documentales y el estado real de los modelos nacionales.
- Usar la interfaz desde móvil y escritorio, navegar el diálogo con teclado y cerrarlo con Escape.

## Datos y límites

Se utiliza `localStorage` (`maxenergy.v1`). **Los datos no se sincronizan entre usuarios, navegadores o dispositivos**, aunque se puedan registrar varias unidades. No hay autenticación ni permisos: el perfil mostrado es un rol local ilustrativo. La conexión a Supabase no se utiliza en esta versión.

La aplicación no guarda cambios si falla la persistencia; muestra un aviso. Un respaldo inválido no reemplaza datos. Si la carga inicial falla, no se sobrescribe el contenido automáticamente. Borrar los datos del navegador puede eliminar registros: descarga respaldos frecuentes y no uses datos sensibles en equipos compartidos.

Para empezar sin demostración: **Configuración → Descargar respaldo → Vaciar y comenzar**. Luego crea tus unidades y sus planes. Si agregas registros a la demostración sin vaciarla, el conjunto sigue marcado como demostración.

Las cantidades se mantienen en su unidad de medida y **no se suman recursos diferentes**. Un plan ausente se muestra como “Sin evaluar”, no como cumplimiento. La ejecución es `consumo / plan × 100`; en vista consolidada el plan es la suma de los planes registrados, por lo que es necesario completar los planes de todas las unidades para hacer una comparación integral. No se aplican tarifas, conversiones energéticas ni factores oficiales; el importe CUP lo introduce el usuario. El gráfico representa registros de consumo, no un sistema de telemedición.

No incluye todavía inventarios de entrada/salida, separación por producto de combustible, tarjetas prepagadas, hojas de ruta, equipos, lecturas de contador, auditoría inmutable, cierres, aprobaciones ni firmas. Por tanto no sustituye un sistema completo de autocontrol.

## Normativa y modelos originales

La investigación inicial se documenta en [docs/investigacion-normativa.md](docs/investigacion-normativa.md). Incluye referencias localizadas a la Resolución 152/2018 del MINEM y al Decreto 110/2024, y una referencia histórica al formulario 5073. No se ha confirmado exhaustivamente su vigencia, modificaciones o aplicación a una entidad específica.

El agua se trata como recurso operativo separado, **sin afirmar que su reporte pertenezca a ONURE**. Las obligaciones de agua, lubricantes y GLP requieren verificación específica.

El siguiente paso para las salidas oficiales es obtener la plantilla vigente y la metodología de cada modelo, confirmar variante/subnúmero y reproducir sus celdas, fórmulas, firmas y reglas; después contrastar con casos aprobados por el responsable de la entidad. Los reportes internos llevan la advertencia **NO OFICIAL** para evitar confusiones.

## Organización del código

- `src/main.tsx`: interfaz, navegación, formularios y persistencia local.
- `src/domain.ts`: tipos, validaciones, agregados y datos de demostración.
- `src/exports.ts`: generación Excel cargada bajo demanda.
- `src/download.ts`: descargas del navegador.
- `src/styles.css`: diseño adaptable sin fuentes ni imágenes externas.
- `tests/domain.test.ts`: pruebas de cálculo e importación.
- `tests/e2e.mjs`: flujo real en Chromium y verificación del Excel generado.

ExcelJS utiliza UUID; se fija mediante `overrides` a una versión corregida compatible con CommonJS. El módulo Excel se carga al exportar para no incorporarlo a la carga inicial. Vite puede advertir sobre el tamaño de ese módulo diferido.
