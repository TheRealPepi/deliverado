# Deliverado · Entregas

Web app para registrar las entregas de los choferes y consultarlas desde la oficina. La usan varias empresas en la misma instalación: cada una ve solo lo suyo y administra a sus propios usuarios (ver [Empresas, usuarios y roles](#empresas-usuarios-y-roles)).

- **Choferes (teléfono):** botón **+ Nueva entrega** → asistente paso a paso: cliente, vehículo, fotos de la mercancía (una o varias, botón **Agregar otra foto**), quién recibe (su foto y su nombre), facturas ya firmadas (número y foto de cada una; botón **Agregar otra factura** si el cliente pide varias), ubicación, pago (**Pagado** o **Crédito**) y anotaciones (opcionales). Al final el chofer le pasa el teléfono al cliente, que elige cómo llegó la entrega ("Todo me llegó bien" o el problema que hubo) y pone su firma o sus iniciales. En el paso de ubicación se muestra la ubicación guardada del cliente: el chofer toca **Continuar con esta ubicación** o **Modificar ubicación para esta entrega** (toma el GPS; solo cambia esa entrega, no la ubicación guardada del cliente). Ven sus entregas del día. Si se cierra el navegador o se va la señal, el avance (fotos incluidas) se guarda en el teléfono y pueden continuar.
- **Oficina (computadora):** tabla de entregas con filtros por fecha, chofer, cliente/factura y estatus; exportación a Excel (CSV); detalle de cada entrega con fotos y mapa; **Descargar PDF** del comprobante para adjuntarlo a un correo. Filtro por pago (pagado/crédito). Pestaña **Rutas** para planear el recorrido del día de un chofer o de un vendedor (ver [Rutas](#rutas)). Pestaña **Empleados** con los choferes y los vendedores (se filtra por tipo, y cada uno lleva a sus entregas o visitas de los últimos 30 días; quien es chofer y vendedor aparece en los dos tipos, con sus entregas en uno y sus visitas en el otro). Pestaña **Clientes** con los clientes y los prospectos, filtrada por tipo (activo, inactivo, prospecto), donde también se dan de alta a mano o se importan desde un Excel (.xlsx); cada uno abre su página, con sus datos, su ubicación, sus contactos y sus últimas entregas y visitas, y desde ahí se renombra o se fusiona con un duplicado (ver [Clientes](#clientes)). Pestaña **Vehículos** para agregar, renombrar o eliminar vehículos. En la página de cada cliente se configuran los avisos de pago por correo o WhatsApp de las entregas a crédito, y en el detalle de una entrega a crédito está el botón **Marcar como pagado** (ver [Recordatorios de pago](#recordatorios-de-pago)). El dueño y los administradores tienen además la pestaña **Configuración**: datos de la empresa, usuarios y recordatorios.
- **Vendedores (teléfono):** **Nueva visita** al llegar con un cliente o prospecto: elige el cliente, toma la foto de la fachada y toca **Empezar visita**, que abre ahí mismo el reporte de cómo fue, empezando por su ubicación; al irse, **Terminar visita** guarda la hora de salida y el reporte. La oficina las ve desde que el vendedor llega en la pestaña **Visitas** (ver [Visitas de venta](#visitas-de-venta)). Si la oficina le armó una ruta, la ve en su inicio como **Tu ruta** (ver [Rutas](#rutas)).

Stack: Vite + React + TypeScript, CSS Modules, Convex (base de datos, fotos y login con Google vía Convex Auth).

## Configuración inicial

Requiere Node.js 20 o más reciente.

1. **Instalar dependencias**

   ```sh
   npm install
   ```

2. **Crear el proyecto en Convex** (abre el navegador para iniciar sesión en Convex y crea `.env.local`):

   ```sh
   npx convex dev
   ```

   Déjalo corriendo en una terminal.

3. **Configurar Convex Auth** (genera las llaves `JWT_PRIVATE_KEY`, `JWKS` y `SITE_URL`):

   ```sh
   npx @convex-dev/auth
   ```

4. **Crear las credenciales de Google** en [Google Cloud Console](https://console.cloud.google.com/apis/credentials):
   - *Create credentials → OAuth client ID → Web application*.
   - *Authorized JavaScript origins*: `http://localhost:5173` y, después, la URL donde publiques la app.
   - *Authorized redirect URIs*: `https://<tu-deployment>.convex.site/api/auth/callback/google`
     (el nombre del deployment está en `.env.local`, en `VITE_CONVEX_URL`, cambiando `.convex.cloud` por `.convex.site`).

5. **Variables de entorno en Convex**:

   ```sh
   npx convex env set AUTH_GOOGLE_ID "<client id>"
   npx convex env set AUTH_GOOGLE_SECRET "<client secret>"
   ```

   - Cualquier cuenta de Google puede iniciar sesión. Si su correo no es usuario de ninguna empresa, la app le muestra el formulario *Crea tu empresa*; quien la crea queda como su dueño y agrega al resto desde **Configuración → Usuarios**. Quien ya es usuario de una empresa entra directo a ella y no puede crear otra.

6. **Arrancar la app** en otra terminal:

   ```sh
   npm run dev
   ```

   Abre <http://localhost:5173>.

### Entrar sin Google en desarrollo

Para probar la app con cada rol sin una cuenta de Google (a mano, o desde un navegador automatizado, que Google rechaza), el deployment de **desarrollo** puede tener usuarios de prueba. Una sola vez:

```sh
npx convex env set TEST_LOGIN_SECRET "$(openssl rand -hex 24)"   # solo en desarrollo: nunca con --prod
npx convex env get TEST_LOGIN_SECRET                             # cópialo a .env.local como VITE_TEST_LOGIN_SECRET=<valor>
npx convex run testLogin:seed                                    # crea la "Empresa de Prueba" y sus usuarios
```

Con `npm run dev`, la pantalla de entrada muestra **Usuarios de prueba**, con un botón por rol (dueño, administrador, oficina, chofer, vendedor, chofer y vendedor), uno sin acceso y un operador (que lo es si corres `npx convex env set SUPPORT_EMAILS operador@prueba.deliverado.test` en desarrollo). Son personas inventadas (`…@prueba.deliverado.test`) que solo pertenecen a esa empresa, con algunos clientes y un vehículo. Para empezar de cero: `npx convex run testLogin:reset` y, cuando termine, otra vez `testLogin:seed`.

En producción no existe: el botón solo está en el servidor de desarrollo (la versión publicada no trae ese código) y el backend solo lo acepta donde está `TEST_LOGIN_SECRET`, nunca en el deployment de producción (`PROD_CONVEX_DEPLOYMENT` en `convex/lib/origins.ts`, el mismo de `netlify.toml`; si cambia el deployment de producción, cambia los dos), y solo para esos correos (`convex/lib/testLogin.ts`).

## Probar desde un teléfono en la misma red

La cámara y el GPS del navegador solo funcionan con HTTPS. Para probar desde un teléfono:

```sh
npm run dev:https
```

Abre en el teléfono la dirección `https://<ip-de-tu-computadora>:5173` que muestra la terminal (acepta el aviso del certificado de prueba) y agrega esa URL a los *Authorized JavaScript origins* de Google. Ten en cuenta que Convex Auth regresa al usuario a `SITE_URL` después del login, así que para esta prueba cambia temporalmente `SITE_URL` a esa misma dirección.

## Publicar

1. Despliega el backend: `npx convex deploy` (crea el deployment de producción; repite el paso 3 y el 5 con `--prod`, por ejemplo `npx convex env set --prod AUTH_GOOGLE_ID ...`).
2. Publica el frontend en Vercel o Netlify con el comando de build
   `npx convex deploy --cmd 'npm run build'` y carpeta de salida `dist`
   (define `CONVEX_DEPLOY_KEY` en el hosting; ver la [guía de Convex](https://docs.convex.dev/production/hosting/)).
3. En producción: `SITE_URL` = la URL pública de la app, y agrega esa URL y el redirect URI de producción en Google Cloud Console.
   La app vive en `https://app.deliverado.com`, así que `SITE_URL` es esa dirección (ver *Las dos direcciones*).
4. Configura el hosting para que todas las rutas sirvan `index.html` (SPA), por ejemplo en Vercel con un rewrite de `/(.*)` a `/`.
5. **Nunca** definas `TEST_LOGIN_SECRET` en producción (ver *Entrar sin Google en desarrollo*). Para comprobarlo: `npx convex env get --prod TEST_LOGIN_SECRET` no debe devolver nada.

## Las dos direcciones

| Dirección | Qué es | Sitio de Netlify | Se construye con |
| --- | --- | --- | --- |
| `app.deliverado.com` | La app, con su inicio de sesión | El de la app: `netlify.toml` de la raíz | `npm run build` → `dist` |
| `deliverado.com` | El sitio público: inicio, privacidad y términos | El del sitio público: `web/netlify.toml` (*Package directory* = `web`) | `npm run build:web` → `dist-web` |

Los dos salen de este repositorio y las direcciones están en `convex/lib/origins.ts`. El inicio de sesión con Google pasa por la dirección de la app, `app.deliverado.com/api/auth/*`. Necesita las dos cosas, en este orden:

1. En Google Cloud, `https://app.deliverado.com/api/auth/callback/google` en los *Authorized redirect URIs*. Si falta, nadie puede entrar (`redirect_uri_mismatch`).
2. En Convex: `npx convex env set --prod CUSTOM_AUTH_SITE_URL https://app.deliverado.com`.

**No lo pases por otra dirección, ni siquiera `deliverado.com`:** en el iPhone, la app instalada abre cualquier otra dirección en una ventana aparte, se pierde la cookie del inicio de sesión y la app regresa a `/entrar` sin ningún aviso.

### Cambio de dirección

La app vivía en `deliverado.com` (y antes en `bioclean-app.netlify.app`, un nombre que ya no es nuestro: nunca lo agregues como dirección permitida de nada). Lo que un teléfono no ha subido solo se puede leer en la dirección donde se guardó.

**Para separar los sitios, en este orden:**

1. Confirma que cada chofer y vendedor ya usa el ícono nuevo, sin nada en **Por subir** en el anterior.
2. Sube la rama `release-2-public-site` sin unirla todavía a `main`.
3. En Netlify, crea un segundo sitio con este repositorio: *Branch to deploy* = `release-2-public-site`, *Base directory* vacío y *Package directory* = `web`. Revísalo en su dirección `.netlify.app`.
4. En el sitio de la app, pon `app.deliverado.com` como dominio principal y quita `deliverado.com` y `www`. Agrégalos enseguida al sitio nuevo: entre una cosa y otra nadie puede iniciar sesión.
5. En el DNS, apunta el CNAME de `www` al sitio nuevo. El registro de `deliverado.com` no cambia.
6. Comprueba que se puede entrar a la app con Google.
7. Une la rama a `main` y cambia el sitio nuevo a *Branch to deploy* = `main`.

Si algo sale mal, regresa `deliverado.com` al sitio de la app: lo guardado en los teléfonos sigue ahí, nada lo borra.

**Qué ve quien abre la app anterior en `deliverado.com`:** el navegador se deshace de la copia guardada de la app (`web/public/sw.js`) y abre el sitio público. Desde el ícono instalado pasa a la app nueva, salvo que haya quedado algo sin subir: entonces pide no borrarla y escribirnos (`src/web/oldApp.tsx`). Para recuperarlo hay que regresar `deliverado.com` al sitio de la app por un momento, con la versión anterior a esta.

## Modo sin señal

La app se puede instalar en el teléfono y funciona sin internet:

- **Instalar** (una vez por teléfono):
  - **Android (Chrome):** en la pantalla de inicio de la app aparece el botón **Instalar**, o menú ⋮ → *Instalar app*.
  - **iPhone (Safari):** botón **Compartir** → **Agregar a pantalla de inicio**. Luego abrir la app desde el ícono e **iniciar sesión ahí** (en iPhone la app instalada no comparte la sesión con Safari). Es importante instalarla: Safari puede borrar los datos guardados de un sitio tras 7 días sin usarlo, pero no los de las apps instaladas.
- **Sin señal:** el chofer abre la app y registra entregas normalmente (fotos y GPS funcionan sin internet). Al tocar *Guardar entrega* se guarda en el teléfono y aparece en **Por subir**.
- **Al volver la señal:** las entregas se suben solas mientras la app esté abierta (en iPhone no se suben con la app cerrada). La fecha y hora que quedan registradas son las del momento en que se guardó, no las de la subida. Si una entrega se sube dos veces por un corte de señal, el servidor la reconoce y no la duplica.
- Si el servidor rechaza una entrega, se queda en el teléfono marcada como *No se pudo subir* con el motivo y el botón **Reintentar**. Nunca se borra sola.
- Para salir de la cuenta hace falta señal, y la app avisa si quedan entregas sin subir.
- Las **visitas** de los vendedores funcionan igual: cada toque (*Empezar visita*, *Terminar visita*) se guarda primero en el teléfono y se sube solo al volver la señal. Las que ya terminaron y siguen sin subir aparecen en **Por subir**.

**Al publicar esta versión por primera vez**, corre una vez (asigna la fecha de entrega a las entregas anteriores para que sigan apareciendo en los filtros por fecha):

```sh
npx convex run deliveries:backfillDeliveredAt          # desarrollo
npx convex run deliveries:backfillDeliveredAt --prod   # producción
```

Repítelo hasta que responda `done: true`.

Después, agrega los vehículos en la pestaña **Vehículos**. Mientras no haya vehículos, el paso de vehículo no detiene al chofer.

## Rutas

En **Rutas → Nueva ruta** la oficina marca los clientes que toca visitar (en la lista o tocando sus puntos en el mapa), elige al chofer o al vendedor y crea la ruta. Una ruta para un chofer es de entregas; una para un vendedor es de visitas (ver *Rutas de visitas* abajo).

- **Base:** la primera vez hay que fijar la base (la bodega). Se puede **escribir la dirección o el nombre del lugar** y elegir una de las sugerencias de Google: el mapa se acerca ahí con un pin que se puede arrastrar (o hacer clic en el punto exacto) y la base se guarda al tocar **Fijar base aquí**. También se puede marcar directo en el mapa o usar la ubicación del navegador. Las rutas se ordenan saliendo de la base; **Volver a la base al final** la agrega como último destino.
- **Tipo de cliente:** cada cliente lleva su etiqueta (*Activo*, *Inactivo* o *Prospecto*, la misma regla que en **Clientes**) y su punto en el mapa va de ese color. Los botones **Todos / Activos / Inactivos / Prospectos**, bajo el buscador, dejan en la lista y en el mapa solo los de ese tipo; las paradas ya marcadas no se ocultan nunca. En *Orden de la ruta* cada parada lleva un punto del color de su tipo.
- **Orden de las paradas:** la app las ordena sola para recorrer menos, midiendo en línea recta (no conoce calles ni sentidos). Se puede cambiar a mano con las flechas; **Optimizar orden** vuelve al orden automático.
- **Clientes sin ubicación guardada:** aparecen como *Sin ubicación* y no se pueden marcar hasta darles una para la ruta con el botón del pin (ver abajo). Un cliente nuevo obtiene su ubicación guardada en su primera entrega.
- **Otra ubicación para la ruta:** el botón del pin, junto a cada cliente, le da una ubicación **solo para esa ruta** (buscando la dirección, haciendo clic en el mapa o arrastrando el pin). Sirve cuando la ubicación guardada está mal, cuando ese día se entrega en otro lugar, o para agregar a un cliente que aún no tiene ubicación. La ubicación guardada del cliente no cambia; para volver a ella, abre el pin y toca **Volver a la ubicación guardada**. El chofer ve un aviso en esa parada. **Editar** y **Usar de nuevo** conservan esas ubicaciones.
- **Editar:** mientras la ruta está activa, **Editar** abre la misma pantalla con sus paradas para agregar, quitar o reordenar, o cambiar de chofer. Sigue siendo la misma ruta: el chofer ve los cambios en su teléfono, vence cuando ya iba a vencer y las paradas ya entregadas siguen marcadas. Al guardar se abre de nuevo el mensaje para compartir, porque el enlace de Google Maps cambia con las paradas.
- **Compartir:** al crear la ruta se abre un mensaje listo para WhatsApp con la lista de paradas y el enlace de Google Maps. El enlace no lleva punto de partida, para que Google Maps navegue desde donde esté el chofer. Google Maps acepta 10 paradas por enlace: una ruta más larga (máx. 25 paradas) lleva varios enlaces, uno por tramo. Las paradas seguidas que están en la misma ubicación van en el enlace como una sola, porque Google Maps no abre una ruta con una parada repetida.
- **En el teléfono del chofer:** la ruta aparece en su pantalla de inicio como **Tu ruta**, también sin señal. Cada parada tiene **Navegar** y **Registrar entrega** (abre el asistente con el cliente ya elegido). Una parada se marca sola como entregada cuando se registra una entrega a ese cliente después de creada la ruta, de cualquier chofer.
- **Rutas de visitas:** en **Nueva ruta**, una empresa con choferes y vendedores que ya entraron a la app elige primero el **Tipo de ruta**, *Entregas (chofer)* o *Visitas (vendedor)*, y después a la persona, en una lista que solo trae a los de ese tipo. Con solo choferes o solo vendedores no se pregunta el tipo: aparece directo la lista de personas. Quien es **chofer y vendedor** está en las dos listas: su ruta es del tipo que elija la oficina, y en su teléfono ve las de los dos tipos, como **Tu ruta de entregas** y **Tu ruta de visitas**. Lo demás se arma, se ordena y se comparte igual. Lo que cambia:
  - En el teléfono del vendedor aparece como **Tu ruta**, y cada parada tiene **Navegar** y **Registrar visita**, que abre la llegada con el cliente ya elegido, en el paso de la foto de la fachada. Con una visita en curso no se puede registrar otra parada: una visita a la vez.
  - Una parada se marca sola como visitada cuando hay una visita a ese cliente después de creada la ruta, de cualquier vendedor, desde que llega (no hace falta el reporte). Una visita cancelada no cuenta. Las entregas no marcan paradas de una ruta de visitas, ni las visitas las de una ruta de entregas.
  - Un **prospecto** no tiene ubicación guardada (las visitas no la guardan): para ponerlo en la ruta hay que darle una con el botón del pin.
  - Al **editar**, si se cambia el tipo de ruta hay que elegir de nuevo a la persona (salvo que sea chofer y vendedor, que se queda); la ruta cambia de tipo, y sus paradas se cuentan desde entonces con las visitas (o las entregas).
  - Las rutas creadas antes de que existieran las de visitas son de entregas; no hubo que migrar nada (`kind` en la tabla `routes`).
- **Vigencia:** el chofer o el vendedor ve la ruta durante 24 horas desde que se creó (`ROUTE_TTL_MS` en `convex/lib/routes.ts`). Después queda en la pestaña como *Vencida* y una tarea diaria (`convex/crons.ts`, 3:00 a.m.) la borra a los 30 días. Las entregas nunca se borran. **Usar de nuevo** abre una ruta nueva con las mismas paradas.

### Llave de Google Maps

El mapa y el buscador de direcciones de **Nueva ruta** usan Google Maps, igual que el mapa pequeño de cada entrega, visita y cliente y el del paso de ubicación en el teléfono. Sin la llave, la pestaña sigue funcionando (se arma la ruta con la lista), pero no hay mapa ni buscador, y los mapas pequeños dicen *Mapa no disponible*.

1. En [Google Cloud Console](https://console.cloud.google.com/) (sirve el mismo proyecto del login con Google), liga una **cuenta de facturación** al proyecto.
2. En *APIs y servicios → Biblioteca* habilita **Maps JavaScript API**, **Places API (New)** y **Maps Embed API** (la de los mapas pequeños).
3. En *Credenciales* crea una **clave de API**:
   - *Restricción de aplicación*: **Sitios web**, con `http://localhost:5173/*` y la URL pública de la app (`https://app.deliverado.com/*`).
   - *Restricción de API*: solo las tres APIs del paso 2.
4. Recomendado: en *Google Maps Platform → Administración de mapas* crea un **ID de mapa** de tipo JavaScript. Sin él se usa el de demostración de Google.
5. Agrega la llave en `.env.local` y en las variables de entorno del hosting (Netlify la lee al construir, así que hay que volver a publicar):

   ```
   VITE_GOOGLE_MAPS_API_KEY=...
   VITE_GOOGLE_MAPS_MAP_ID=...   # opcional
   ```

- **Costo:** Google da 10,000 usos gratis al mes de cada cosa (cargas del mapa, búsquedas y consultas de lugar); esta pestaña usa unas decenas. Para estar seguro de no pagar nunca, pon un límite diario de cuota en Maps JavaScript API y Places API (New). Los mapas pequeños (Maps Embed API) son gratis y sin límite.
- **La llave es visible** para quien abra la app (es una llave de navegador): lo que la protege son las restricciones del paso 3.
- Lo que se escribe en el buscador se envía a Google, y solo busca dentro de Cozumel (`COZUMEL` en `src/lib/geocode.ts`).
- Si el mapa muestra *Google Maps rechazó la llave*, revisa los pasos 1 a 3 (facturación, APIs habilitadas y la dirección web permitida).
- Si el mapa carga pero el buscador dice *Google no aceptó la búsqueda*, falta **Places API (New)**: debe estar habilitada en el mismo proyecto de la llave (no confundir con la *Places API* anterior) y marcada en la *Restricción de API* de la llave. El cambio tarda unos minutos en aplicar.

## Visitas de venta

Para los vendedores: quien visita clientes y prospectos para vender, no para entregar. Todas las empresas las tienen: basta dar a alguien el rol **Vendedor** (o **Chofer y vendedor**, si también entrega) en **Configuración → Usuarios**.

Una visita es un solo recorrido en el teléfono del vendedor: la llegada (cliente, foto de la fachada y *Empezar visita*) y, enseguida, el reporte, que acaba con *Terminar visita*. La visita dura de un toque al otro.

- **Nueva visita** (botón de la pantalla de inicio, como *Nueva entrega*): la llegada, en tres pasos. Hasta tocar *Empezar visita* no se guarda nada; cerrar el asistente no deja rastro.
  1. **Cliente o prospecto:** se elige de la lista o se escribe uno nuevo. El **tipo de visita** (prospecto nuevo, cliente actual, cliente inactivo) lo pone la app y el vendedor no lo cambia: un nombre nuevo o un prospecto es prospecto, y un cliente inactivo lo es por la misma regla que en **Clientes** (los días sin entregas que eligió la empresa, o lo que marcó la oficina). Si el teléfono todavía no conoce al cliente (una parada de la ruta abierta antes de que baje la lista), el tipo lo pone el servidor al recibir la visita.
  2. **Foto de la fachada** o del letrero, tomada con la cámara, como comprobante de que llegó. Sin foto no se puede registrar la llegada.
  3. **Empezar visita:** la hora de llegada es la del momento en que se toca, y la app pasa directo al reporte, sin volver al inicio.
- **Visita en curso** (pantalla de inicio): aparece si el vendedor cerró el reporte antes de terminar la visita. Muestra la visita con su cliente y la hora de llegada, el botón **Continuar visita**, que vuelve al reporte donde se quedó, y el enlace **Cancelar visita**.
- **Reporte:** se abre al empezar la visita. Un asistente pensado para llenarse en menos de dos minutos, casi todo con botones. Lo que se va llenando se guarda en el teléfono (fotos incluidas), así que se puede cerrar a media visita y continuarlo después.
  1. **Ubicación:** el teléfono toma su ubicación (GPS) al entrar al paso y la muestra en el mapa; se puede actualizar hasta terminar la visita. Es obligatoria, y llega a la oficina junto con el reporte.
  2. **Con quién habló:** nombre, puesto, WhatsApp y la foto de su tarjeta de presentación, todo obligatorio. La tarjeta no se vuelve a pedir si la persona elegida ya tiene una guardada (se puede tomar otra si cambió). Si el cliente ya tiene personas guardadas (ver *Contactos* abajo), se elige de la lista **Persona** y sus datos se llenan solos; **Otra persona…** deja escribir a alguien nuevo.
  3. **Resultado:** levantó pedido (pide el monto), pidió cotización, se dejó muestra, volver a visitar o sin interés (pide el motivo: precio, ya tiene proveedor, no decide él, otro).
  4. **Próximo paso** y **fecha de seguimiento**, obligatorios salvo en *sin interés*.
  5. **Terminar visita:** guarda la hora de salida, al momento, y el reporte, que desde entonces ya no se puede cambiar. La duración de la visita es de *Empezar visita* a este toque. La foto de la fachada, tomada al llegar, sube con el reporte.
- **El cliente no se cambia después de la llegada:** si se eligió mal, se cancela la visita y se registra otra.
- **Una visita a la vez:** el botón *Nueva visita* aparece cuando la anterior ya se terminó (o se canceló).
- **Si tarda en tocar *Terminar visita*:** la hora de salida es la de ese toque, así que conviene terminar la visita al irse. Si la visita lleva más de 12 horas abierta, la app ya no guarda hora: queda como **Salida sin registrar**, sin hora de salida, duración ni ubicación. La app nunca inventa una hora.
- **Cancelar visita:** una visita sin reporte se puede cancelar (un toque por error, no había nadie). No se borra: la oficina la ve como **Cancelada**, con su cliente y su hora de llegada (la foto de la fachada no se sube).
- **En la oficina:** la pestaña **Visitas** muestra cada visita, con su cliente, desde que el vendedor la empieza, así que también sirve para ver quién está dónde. Tiene filtros por fecha, vendedor, cliente, tipo de visita, estado, resultado y nombre de cliente o contacto. Los estados son **En visita** (la empezó y no la ha terminado), **Sin reporte** (lleva más de 12 horas abierta sin terminarse), **Completa** y **Cancelada**. El detalle tiene las horas y la duración y, desde que llega el reporte, las fotos y la ubicación en el mapa. (Las visitas más antiguas muestran la ubicación de llegada, y a cuántos metros de ella fue la de salida.) El vendedor ve solo sus propias visitas.
- **Prospectos:** un nombre nuevo escrito en una visita se guarda en la lista de clientes marcado como *Prospecto* (se ve en la pestaña **Clientes**) cuando se guarda el reporte; una visita cancelada no deja prospecto. Los choferes no lo ven al registrar una entrega hasta que deja de ser prospecto: cuando una visita termina en *levantó pedido*, cuando se le registra la primera entrega o cuando la oficina lo marca como cliente en su página.
- **Seguimientos:** por ahora la fecha de seguimiento y el próximo paso solo se guardan y se muestran. No hay avisos ni lista de pendientes.
- De una visita no se puede editar ni borrar nada una vez guardado (la llegada, la salida, el reporte), igual que una entrega.
- **Límites:** una visita que solo quedó en el servidor (teléfono perdido o app reinstalada a media visita) no se puede retomar desde otro teléfono; la oficina la ve *Sin reporte*. La app no detecta sola que el vendedor se fue: en un navegador no se puede seguir la ubicación con la app cerrada.

## Contactos

Las personas de cada cliente se guardan para no volver a escribirlas: con quién habló un vendedor y quién recibió una entrega.

- **De dónde salen:** de cada reporte de visita y de cada entrega. Nadie los da de alta aparte.
- **En el teléfono:** en *¿Con quién hablaste?* (visita) y en *¿Quién recibe?* (entrega) aparece la lista **Persona** con los contactos de ese cliente, el más reciente primero. Al elegir uno se muestran su puesto y su WhatsApp, sin poder cambiarse por accidente: **Editar** abre los campos para corregirlos, y el contacto guardado se actualiza (el nombre queda fijo). Si a la persona le falta un dato que la visita pide, los campos se abren solos. **Otra persona…** agrega a alguien nuevo. Un cliente sin contactos no muestra lista, solo los campos.
- **En una entrega** basta el nombre de quien recibe (puesto y WhatsApp son opcionales), y es obligatorio. En una visita se piden los tres, así que al elegir a alguien que un chofer guardó solo con su nombre hay que completarlo.
- **La misma persona no se duplica:** se reconoce por su WhatsApp o, si a alguno le falta el número, por su nombre (sin importar acentos ni mayúsculas). Dos personas con el mismo nombre y distinto número son dos contactos.
- **Quién los ve:** vendedores y choferes ven los contactos de todos los clientes, con nombre, puesto y WhatsApp (de la tarjeta, solo si ya hay una), y se guardan en su teléfono para funcionar sin señal. Los *Datos* del cliente y sus recordatorios de pago siguen siendo solo de la oficina.
- **La oficina** los ve en la página del cliente y puede **Editar** uno (un nombre mal escrito, un número nuevo) o **Quitar** a quien ya no está. Las visitas y entregas ya registradas conservan lo que se dijo entonces.
- **Sin señal:** una persona escrita en una visita o entrega que aún no se sube no aparece en la lista hasta que se suba.
- **Al fusionar** dos clientes, sus contactos se juntan.

**Al publicar esta versión por primera vez**, publica primero el backend y corre una vez (guarda como contactos a las personas de las visitas anteriores):

```sh
npx convex run clientContacts:backfillFromVisits          # desarrollo
npx convex run clientContacts:backfillFromVisits --prod   # producción
```

Sigue solo hasta terminar. Correrlo de nuevo más adelante no duplica a nadie, pero regresa los contactos que la oficina haya quitado.

## Clientes

La pestaña **Clientes** lista a todos los clientes y prospectos de la empresa. Aparecen solos cuando un chofer registra una entrega a un nombre nuevo o cuando un vendedor reporta una visita a un prospecto, y la oficina también puede darlos de alta:

- **Nuevo cliente:** uno por uno, con su nombre, si es cliente o prospecto, sus datos y, si se quiere, sus recordatorios de pago. Mientras se escribe el nombre avisa si ya existe (sin importar acentos, mayúsculas ni puntos) y no deja duplicarlo. Al guardar se abre su página.
- **Importar:** muchos a la vez desde un Excel (.xlsx). No se aceptan CSV.
  - **Plantilla:** *Descargar plantilla (.xlsx)* baja un Excel con la hoja **Clientes**: arriba de los encabezados trae las instrucciones, qué va en cada columna y una fila de ejemplo, que no se importan; *Tipo* tiene una lista para elegir. El archivo lleno se sube con *Elegir archivo* o arrastrándolo al recuadro. Columnas de la plantilla: *Nombre* (obligatorio), *Tipo* (Cliente o Prospecto; vacío = Cliente), *Nombre de contacto principal*, *Teléfono*, *Dirección*, *Correo* y *WhatsApp*. Un archivo también puede traer *Notas*, *Días de crédito* y *Avisar por* (Correo, WhatsApp, Ambos o No avisar), que se importan aunque la plantilla ya no los tenga. Los encabezados pueden estar en cualquiera de las primeras 10 filas y las columnas se reconocen por su nombre, en cualquier orden y con otros nombres comunes (*Cliente*, *Email*, *Celular*…).
  - **Vista previa:** antes de guardar nada, cada fila dice qué pasará: **Nuevo**, **Ya existe** (con cada cambio, de lo guardado a lo del archivo), *sin cambios*, o el error que impide guardarla (correo o teléfono inválido, nombre repetido en el archivo, avisos sin correo/WhatsApp o sin días de crédito…). Las filas con error no se importan.
  - **Clientes que ya existen:** solo se actualizan los que la oficina aprueba, uno por uno o con *Aprobar todos*; los demás se dejan como están. Una celda vacía no borra lo que ya tiene el cliente, y un cliente nunca vuelve a ser prospecto por un archivo (un prospecto sí pasa a cliente).
  - La dirección se guarda como texto; la ubicación en el mapa sigue saliendo de la primera entrega o del pin en Rutas. Hasta 1000 filas por archivo, y se guardan todas o ninguna.

- **Tipo:** lo pone la app, y la oficina lo puede cambiar. **Prospecto** es el que agregó un vendedor y aún no pide ni recibe nada; **Activo**, el cliente con una entrega en los últimos 90 días (o al que todavía no se le entrega nada: pidió en una visita, o la oficina lo marcó como cliente); **Inactivo**, el que lleva más de 90 días sin entregas. Es la misma regla con la que la app pone el tipo de una visita. La lista se filtra por tipo y se busca por nombre o por contacto.
  - **Días para pasar a inactivo:** 90 si la empresa no elige otros (de 1 a 999). Los cambian el dueño y los administradores en **Configuración → Empresa → Clientes inactivos** o con *Cambiar*, bajo los filtros de **Clientes**: es el mismo ajuste. El tipo no se guarda, se calcula al mostrarlo, así que el cambio vale enseguida para todos (`convex/lib/clientStatus.ts`).
- **La página del cliente** (se abre tocando su fila) reúne todo lo suyo:
  - **Datos:** contacto, teléfono, dirección y notas, que escribe la oficina. Solo los ve la oficina.
  - **Ubicación:** la guardada, en el mapa. Se puede quitar (la siguiente entrega guarda una nueva) o fijar buscando la dirección o marcando el punto (necesita la llave de Google Maps, como las rutas).
  - **Recordatorios de pago:** ver [Recordatorios de pago](#recordatorios-de-pago).
  - **Contactos:** las personas con quienes hablaron los vendedores y las que recibieron entregas (ver [Contactos](#contactos)). **Editar** y **Quitar** cambian la lista que ven vendedores y choferes.
  - **Últimas entregas y visitas**, con el seguimiento que dejó pendiente la última visita. **Ver todas** abre la pestaña Entregas o Visitas filtrada a ese cliente.
- **Renombrar y fusionar:** arriba de la página. **Fusionar…** une dos clientes que son el mismo escrito diferente: las entregas, visitas, contactos, avisos y paradas de rutas pasan al que se queda, y no se puede deshacer.
- **Cambiar el tipo a mano:** al tocar su etiqueta (*Activo*, *Inactivo* o *Prospecto*), arriba de la página del cliente, se abre un menú que dice qué hace cada opción. Vale hasta que pase algo nuevo:
  - **Inactivo:** hasta su siguiente entrega. Los choferes lo siguen viendo.
  - **Activo:** los días sin entregas se cuentan de nuevo desde ese momento; si se cumplen, vuelve a inactivo.
  - **Prospecto:** los choferes dejan de verlo hasta su siguiente pedido o entrega. También se puede con un cliente que ya tiene entregas, que se conservan.

## Recordatorios de pago

Cada cliente puede recibir avisos por correo, por WhatsApp o por ambos de sus entregas a **crédito** que siguen sin pagar: uno **una semana antes** de la fecha límite de pago y otro **el día que vence**.

- **Fecha límite** = día de la entrega + los *días de crédito* del cliente. Si cambias los días de crédito de un cliente, cambia la fecha límite de sus entregas pendientes.
- **Configurar un cliente:** en su página (pestaña **Clientes**), **Recordatorios de pago → Editar**: días de crédito, correo, WhatsApp y por dónde avisarle. **Enviar prueba** manda un mensaje de ejemplo a lo guardado, y ahí mismo se ven los últimos avisos enviados (y el motivo si alguno falló). Estos datos solo los ve la oficina; no se guardan en los teléfonos de los choferes.
- **Marcar como pagado:** en el detalle de la entrega. Una entrega pagada ya no genera avisos.
- **Un mensaje por cliente:** las facturas de un cliente que vencen el mismo día van juntas en un solo mensaje. Los mensajes llevan los números de factura y la fecha límite (la app no guarda importes).
- **Cuándo se envían:** todos los días a partir de las 9:00 a.m. en la zona horaria de cada empresa (una tarea revisa cada hora a qué empresas les toca; `convex/crons.ts`). Si un envío falla, se reintenta al día siguiente (el aviso del día de vencimiento, hasta 3 días después).
- Con 7 días de crédito o menos solo se envía el aviso del día de vencimiento.

### Activarlos

> **En desarrollo:** por ahora ninguna empresa puede encenderlos; la pantalla muestra un aviso y el servidor lo rechaza. Las que ya los tenían encendidos los conservan y pueden apagarlos. Para habilitarlos, cambia `REMINDERS_AVAILABLE` a `true` en `convex/lib/due.ts`.

Cada empresa los enciende en **Configuración → Recordatorios**, eligiendo desde qué día de entrega se avisa. Solo las entregas hechas a partir de ese día generan avisos, así que las entregas a crédito anteriores nunca los envían. Sin fecha, están apagados.

Para ver qué se enviaría sin enviar nada (y con otra fecha, para probar). `companies:list` da el id de cada empresa:

```sh
npx convex run companies:list
npx convex run reminders:run '{"companyId": "<id>", "dryRun": true}'
npx convex run reminders:run '{"companyId": "<id>", "dryRun": true, "today": "2026-12-15"}'
```

### Correo (Resend)

Todas las empresas envían con la misma cuenta de [Resend](https://resend.com). Quien opera la instalación la configura una vez:

```sh
npx convex env set RESEND_API_KEY "re_..."
# Dirección compartida, en un dominio verificado en Resend, para las empresas sin dominio propio.
npx convex env set REMINDER_DEFAULT_FROM_EMAIL "avisos@tu-dominio.com"
```

- **Empresa sin dominio propio:** sus correos salen de esa dirección compartida, con el nombre de la empresa. Tiene que escribir un *correo de respuesta* en **Configuración → Recordatorios**, que es a donde llega lo que contesten sus clientes.
- **Empresa con dominio propio:** verifica su dominio en Resend (registros DNS) y actívalo. Desde entonces elige el nombre y lo que va antes de la arroba:

  ```sh
  npx convex run companies:setSenderDomain '{"companyId": "<id>", "senderDomain": "empresa.com"}'
  ```

  El dominio nunca se escribe desde la app: con una sola cuenta de Resend, una empresa podría enviar a nombre del dominio de otra.
- **Enviarme una prueba** (en esa misma pantalla) manda un recordatorio de ejemplo al correo del administrador y muestra el error de Resend si algo falla.

### WhatsApp (WhatsApp Cloud API de Meta)

Cada empresa usa su propia cuenta de WhatsApp Business. WhatsApp solo permite que una empresa inicie una conversación con **plantillas aprobadas por Meta**.

1. En [Meta for Developers](https://developers.facebook.com/) crea una app de tipo *Business* con el producto **WhatsApp**, ligada al portafolio de negocio de la empresa, y registra el número desde el que se enviarán los avisos.
2. En *WhatsApp Manager → Plantillas de mensajes* crea estas dos plantillas, categoría **Utilidad**, idioma **Español (MEX)**, con tres variables en el cuerpo (nombre del cliente, facturas y fecha):

   - `recordatorio_pago_proximo`

     > Hola, {{1}}. Le recordamos que el pago de la(s) factura(s) {{2}} vence el {{3}}. Si ya realizó el pago, por favor haga caso omiso de este mensaje. Gracias. *Nombre de la empresa*

   - `recordatorio_pago_vencimiento`

     > Hola, {{1}}. Le recordamos que la(s) factura(s) {{2}} tiene(n) como fecha límite de pago el {{3}}. Si ya realizó el pago, por favor haga caso omiso de este mensaje. Gracias. *Nombre de la empresa*

3. Crea un *usuario del sistema* con un token permanente con permiso `whatsapp_business_messaging`.
4. En **Configuración → Recordatorios → WhatsApp** escribe el *identificador del número de teléfono* y guarda el token. Si las plantillas tienen otros nombres o idioma, escríbelos ahí (por defecto, los de arriba y `es_MX`). El token se guarda aparte y la app nunca lo vuelve a mostrar.
5. Los clientes deben haber aceptado recibir mensajes de la empresa por WhatsApp (requisito de Meta).

`WHATSAPP_API_VERSION` (por defecto `v26.0`) es la única variable de WhatsApp que queda en Convex, y vale para todas las empresas. Prueba cada cliente con **Enviar prueba** antes de activar los avisos.

**Íconos:** se generan desde `public/app-icon.svg` con `npx pwa-assets-generator`.

## Empresas, usuarios y roles

- **Una empresa por correo.** Un correo es usuario de una sola empresa. Todo lo que se registra (clientes, entregas, facturas, vehículos, rutas, recordatorios, visitas) pertenece a la empresa de quien lo registró, y ninguna función devuelve ni cambia datos de otra.
- **Crear una empresa:** cualquiera que entre con Google y cuyo correo no sea usuario de ninguna empresa ve el formulario *Crea tu empresa* y queda como su dueño. Quien ya es usuario de una empresa (dueño, administrador, oficina, chofer o vendedor) no puede crear otra. Un empleado al que todavía no agregan también ve el formulario; la pantalla le pide que no cree otra empresa y que su administrador agregue su correo.
- **Usuarios:** en **Configuración → Usuarios** se agrega el correo de Google de cada persona con su rol. No se envía invitación: la persona tiene acceso en cuanto entra con esa cuenta, y mientras tanto aparece como *Aún no ha entrado*. Cambiar el rol o quitar a alguien aplica en su siguiente acción.

  | Rol | Puede |
  | --- | --- |
  | **Dueño** | Todo. Es quien creó la empresa; no se puede quitar ni cambiar de rol. |
  | **Administrador** | Todo: el trabajo diario, los usuarios y la configuración de la empresa. |
  | **Oficina** | El trabajo diario: entregas, rutas, clientes, vehículos y pagos. No ve Configuración. |
  | **Chofer** | Registrar entregas desde su teléfono y ver sus rutas. |
  | **Vendedor** | Registrar sus visitas a clientes y prospectos desde su teléfono y ver sus rutas. No registra entregas (ver [Visitas de venta](#visitas-de-venta)). |
  | **Chofer y vendedor** | Las dos cosas desde el mismo teléfono: registrar entregas y visitas, y ver sus rutas de los dos tipos. |

  Cada persona tiene un solo rol. Quien hace entregas y visitas lleva el rol **Chofer y vendedor**: en su pantalla de inicio tiene **Nueva entrega** y **Nueva visita**, con lo de las dos cosas en la misma página, y puede registrar una entrega con una visita en curso. Dale ese rol cuando su teléfono ya haya abierto, con señal, la versión de la app que lo conoce: una versión anterior le pide actualizar la app.

- **Configuración → Empresa:** logo (aparece en el encabezado de la app, junto al nombre; PNG, JPG o WebP, cuadrado u horizontal hasta 4 veces más ancho que alto, y de al menos 120 px de ancho y de alto), nombre (aparece en la app, en los PDF y en los recordatorios), lema, zona horaria (los días y las fechas límite de pago se cuentan en ella), país (los teléfonos escritos sin clave de país se toman de él) y zona de servicio (la búsqueda de direcciones al armar rutas se limita a ella).
- **Para quien opera la instalación** (comandos internos, no están en la app):

  ```sh
  npx convex run companies:list                                                     # empresas, dueños e ids
  # Crea la empresa de alguien que aún no ha entrado: al iniciar sesión con ese correo ya es su dueño.
  npx convex run companies:createFor '{"email": "cliente@gmail.com", "name": "Empresa", "timeZone": "America/Cancun", "country": "MX"}'
  npx convex run companies:setSenderDomain '{"companyId": "<id>", "senderDomain": "empresa.com"}'
  npx convex run members:transferOwnership '{"companyId": "<id>", "email": "nuevo-dueno@gmail.com"}'
  ```

### Operadores: preparar una empresa y dar soporte

Quien opera la plataforma entra a las empresas **como sí mismo**, nunca como uno de sus usuarios. Los operadores son los correos de `SUPPORT_EMAILS` (separados por comas); sin esa variable no hay ninguno, y quitar un correo le quita el acceso de inmediato:

```sh
npx convex env set SUPPORT_EMAILS "ana@deliverado.com, luis@deliverado.com"   # con --prod en producción
```

Con esa cuenta de Google, la página `/operador` muestra todas las empresas:

- **Preparar empresa** la crea sin dueño. Al entrar se puede cambiar todo (logo, configuración, vehículos, clientes), agregar **Clientes de ejemplo** y alternar entre la oficina y la app del teléfono para enseñarla. No envía ningún recordatorio. Los clientes de ejemplo solo llevan ubicación si la empresa ya tiene zona de servicio.
- **Entregar** pide el correo del dueño. Borra los clientes de ejemplo, los que se crearon al registrar entregas o visitas de prueba, y todas las entregas, visitas, rutas y contactos; conserva lo demás y al final le da la empresa. Si ya sabes el correo y no hay nada que preparar, también sirve `companies:createFor`.
- **Entrar** a una empresa en uso dura una hora, solo vale en ese navegador y es de **solo lectura**. **Permitir editar** se activa aparte y dura hasta salir. Con la edición activa, soporte puede agregar usuarios y cambiar sus roles en **Configuración → Usuarios**, incluidos administradores. No puede agregar cuentas de operadores (`SUPPORT_EMAILS`) ni cambiar su rol, asignar o cambiar el rol de dueño, ni quitar usuarios. Tampoco puede registrar entregas o visitas, cambiar el token de WhatsApp, enviar pruebas ni exportar los datos.

Cada acceso queda en la tabla `supportSessions` (panel de Convex): quién, cuándo y si se permitió editar, no cada cambio. Por ahora la app no pide un motivo ni se lo muestra a la empresa; `support.log` ya lo devuelve a su dueño y administradores para cuando se quiera mostrar. Lo que un chofer tiene sin subir está en su teléfono: desde aquí no se ve.

Todo pasa por `getViewer` (`convex/lib/access.ts`), que es donde se rechaza cualquier cambio en modo solo lectura. Una **acción** nueva que envíe algo tiene que comprobar `support` por su cuenta, como `companies.viewerReminderConfig`: ahí `getViewer` no la distingue de una consulta.

### Publicar esta versión sobre la anterior

La versión anterior (la de "preparación") dejó creada la primera empresa y le asignó todos los datos, pero el acceso seguía saliendo de `ADMIN_EMAILS` y `ALLOWED_EMAILS`. Con esta versión el acceso sale de los usuarios de cada empresa. **Antes de publicarla**, todavía con la versión anterior en producción:

```sh
# 1. Respaldo.
npx convex export --prod --path respaldo.zip

# 2. Deja de cambiar ADMIN_EMAILS y ALLOWED_EMAILS, y copia por última vez las listas
#    (y la configuración de recordatorios) a la empresa.
npx convex run --prod migrations:backfillCompany '{"ownerEmail": "tu-correo@gmail.com"}'

# 3. Tiene que responder "ready": true. Si no, corre migrations:stampRows y vuelve a revisar.
npx convex run --prod migrations:status

# 4. La dirección compartida de los recordatorios.
npx convex env set --prod REMINDER_DEFAULT_FROM_EMAIL "avisos@tu-dominio.com"
```

Luego publica. Si alguna fila se quedó sin empresa, Convex rechaza la publicación y producción sigue en la versión anterior, sin cambios. Después de publicar:

- Entra como dueño, como alguien de oficina y como chofer, y revisa **Configuración → Usuarios** y **Recordatorios** (el remitente de la primera empresa quedó con el dominio que tenía `REMINDER_FROM_EMAIL`).
- No borres todavía `ADMIN_EMAILS`, `ALLOWED_EMAILS`, `REMINDERS_START_DATE`, `REMINDER_FROM_EMAIL`, `REMINDER_REPLY_TO` ni las `WHATSAPP_*`: ya no se leen, pero permiten volver a la versión anterior. Volver solo es seguro **mientras exista una sola empresa**, así que espera unos días de uso normal antes de crear la segunda. Después se pueden borrar.
- Los teléfonos de los choferes no necesitan nada: la app instalada se actualiza sola y conserva sus entregas pendientes de subir.

## Sitio público

`deliverado.com`, aparte de la app y sin nada cargado de otros sitios. Las páginas están en `src/pages/public/`; lo que las arma, en `src/web/` y `web/`. Al construir se escriben como HTML terminado (`web/build.mjs`), así que se leen sin esperar a JavaScript. Para trabajar en ellas: `npm run dev:web`.

| Dirección | Qué es |
| --- | --- |
| `/` | Página de inicio: el problema, cómo funciona, funciones, planes, oferta de lanzamiento y preguntas. |
| `/privacidad` | Privacidad y manejo de datos. |
| `/terminos` | Términos y condiciones. **Es un borrador:** debe revisarlo un abogado. |

- **Qué se edita y dónde:** todo lo que cambia con el negocio está en `src/pages/public/content.ts`: el número de WhatsApp, los planes y sus precios, las notas al pie, la oferta de lanzamiento, las preguntas y los datos de quien opera el servicio (`LEGAL`: razón social, domicilio y correo, que aparecen en los términos cuando se llenan). Los textos siguen la presentación de ventas (`Deliverado_Presentacion_Ventas.pdf`): si cambia una, cambia la otra. `content.test.ts` revisa que el precio anual de cada plan sea el mensual por los meses que se cobran.
- **Registrarse:** los botones de registro y prueba (encabezado, menú, portada y cierre) llevan a `app.deliverado.com/entrar` (`SIGN_IN_URL`): se entra con Google y se crea la empresa ahí mismo. Los botones de los planes, la oferta de fundador y el contacto siguen abriendo WhatsApp con un mensaje ya escrito (`whatsappLink`).
- **Oferta de lanzamiento:** cuando se acaben los lugares, pon `FOUNDER_OFFER.enabled` en `false`: la página de inicio quita su sección, sus botones y su pregunta, y los términos sus cláusulas.
- **Video de demostración:** está en `web/public/demo/` (video, portada `.jpg` y subtítulos `.vtt`) y se muestra en `/#video` (`DemoVideo.tsx`). Enseña la app real con una empresa y datos ficticios. No menciona precios, la oferta ni funciones de 2027, para que no caduque. Si lo cambias, ponle otro nombre a los archivos y actualízalo en `DemoVideo.tsx`: así nadie ve una copia guardada.
- **Funciones con asterisco:** las que la presentación marca "en lanzamiento durante 2027" (`upcoming` en los planes y en la lista de funciones de `LandingPage.tsx`). Quita la marca cuando una se libere.
- **Los planes no se aplican en la app:** hoy todas las empresas tienen todas las funciones. El sitio solo describe los planes.
- **Iniciar sesión** lleva a `app.deliverado.com/entrar`. Cualquier dirección que no sea del sitio pasa a la app (`web/netlify.toml`), para que sirvan los enlaces de antes.
- **Título, descripción y lo que muestra un enlace compartido** (WhatsApp, Facebook): en `src/web/pages.ts`, por página. La imagen es `web/public/og-image.png`.
- **Las pantallas de la página** (el teléfono, el panel, el mapa de la ruta) están dibujadas en HTML y SVG con datos de ejemplo; no son capturas.

## Privacidad y seguridad

- **Página pública:** `/privacidad` (`src/pages/public/PrivacyPage.tsx`) explica a clientes y prospectos qué datos se guardan, con qué proveedores, quién los ve y cómo se protegen. Se abre sin iniciar sesión y está ligada desde el pie del sitio público y desde la pantalla de entrada. Actualízala cuando cambien los datos, los proveedores o estas prácticas; la sección *Seguridad y privacidad* de la página de inicio resume lo mismo.
- **Fotos y firmas:** nunca se entregan como enlaces públicos. Cada foto se abre en `https://<deployment>.convex.site/foto?en=<entrega|visita|contacto>&id=<registro>&foto=<lugar>`, que solo la envía a quien inició sesión y puede abrir ese registro: la oficina, el chofer de esa entrega o el vendedor de esa visita (`convex/photos.ts`). El enlace nombra el registro y el lugar de la foto (`firma`, `factura-0`…), no el archivo. La app las pide con su sesión y las guarda en memoria hasta salir de la cuenta (`src/lib/photos.ts`); el navegador no las guarda en caché. El logo de la empresa sí es público.
- **Encabezados de seguridad:** en `netlify.toml` (Content-Security-Policy, HSTS y otros). Si la app empieza a cargar algo de otro sitio, agrégalo a la política o el navegador lo bloquea (la consola dice *Refused to … Content Security Policy*).
- **Exportar:** en **Configuración → Empresa → Exportar todos los datos**, el dueño o un administrador descarga un .zip con todas las tablas (CSV y JSON) y todas las fotos, con un `LEEME.txt` que explica el contenido.
- **Borrar los datos de una persona** (derechos ARCO), cuando la empresa lo pide (comando interno; en la app, **Quitar** solo la saca de la lista de contactos). Borra su nombre, puesto, WhatsApp, su foto de quien recibe y su tarjeta en todas las entregas y visitas de ese cliente donde aparece (la misma regla con la que se reconoce a un contacto: WhatsApp, o nombre si a alguno le falta), y lo quita de los contactos. Las entregas y visitas quedan, con sus facturas, firmas y resultados. El id del contacto está en el panel de Convex (tabla `clientContacts`).

  ```sh
  npx convex run privacy:erasePerson '{"contactId": "<id>"}'
  ```

- **Borrar una empresa** que deja de usar la app, después de darle su exportación (comando interno). Sin `confirm` solo dice qué se borraría; con el nombre exacto de la empresa lo borra todo, por partes, hasta terminar: datos, fotos, usuarios y sus inicios de sesión, configuración y la empresa. Las demás empresas no se tocan. Los respaldos de Convex no se tocan; vencen solos.

  ```sh
  npx convex run privacy:deleteCompany '{"companyId": "<id>"}'
  npx convex run privacy:deleteCompany '{"companyId": "<id>", "confirm": "<nombre exacto>"}'
  ```

## Notas

- **Zona horaria:** las fechas se muestran y filtran en la zona horaria de la empresa (**Configuración → Empresa**), esté donde esté el teléfono o la computadora.
- **Fotos:** se reducen en el teléfono (JPEG) antes de subirlas, para que suban rápido con datos móviles y ocupen poco espacio: la factura a máx. 1600 px, para que se lean el número y la firma; las de quien recibe y de la mercancía a máx. 1280 px. Los valores están en `PHOTO_PRESETS` (`src/lib/image.ts`).
- **Clientes:** si un chofer escribe un cliente que no existe, se crea automáticamente. Mayúsculas, acentos, puntos y espacios extra se ignoran al comparar ("Hotel Casa México." = "HOTEL CASA MEXICO"). Si aun así se crean duplicados, únelos desde la página de uno de ellos con **Fusionar…** (ver [Clientes](#clientes)).
- **Factura repetida:** si un número de factura ya está en otra entrega del mismo cliente (de cualquier chofer), el asistente pregunta si es un **seguimiento** de esa entrega. Con "Sí" el chofer continúa y la entrega queda marcada como *Seguimiento*; con "No" no puede continuar hasta corregir el número o quitar la factura, para no duplicar la entrega. Si la factura ya está registrada para **otro cliente** no hay seguimiento posible: el asistente no deja continuar hasta corregir el número o el cliente. Sin señal no se puede consultar: la entrega se guarda y, al subirse, queda marcada como *Posible duplicado* para que la oficina la revise (lo mismo si dos choferes registran la misma factura casi al mismo tiempo). Ambas marcas se ven en la lista de entregas, en el detalle y en el CSV.
- **Ubicación del cliente:** la primera entrega de un cliente guarda su ubicación. En las siguientes, si el chofer la modifica a más de 75 m, la entrega queda marcada como *Ubicación modificada en esta entrega*. Al continuar con la ubicación guardada, la app toma el GPS del chofer en segundo plano como comprobante (se ve en el detalle de la entrega).
- **Pago:** una entrega a crédito se marca como pagada desde su detalle (solo la oficina). Las entregas anteriores a esta función conservan lo que registró el chofer.
- **Visitas:** publicar la versión que las trae no requiere correr nada. El monto de un pedido es un número sin moneda. La ubicación de una visita no cambia la ubicación guardada del cliente (esa la fija su primera entrega).
- **Vehículos:** la lista se guarda en el teléfono como la de clientes, así que funciona sin señal. Eliminar un vehículo solo lo oculta para los choferes; las entregas anteriores lo conservan y se puede restaurar.

## Estructura

```
convex/            Backend: esquema, funciones y reglas de acceso
  lib/access.ts    Quién puede qué: roles, permisos y a qué empresa pertenece cada fila
  companies.ts     Crear una empresa y su configuración
  members.ts       Usuarios de una empresa y sus roles
  support.ts, lib/operators.ts  Operadores: preparar y entregar una empresa, y entrar a dar soporte
  testLogin.ts, lib/testLogin.ts  Usuarios de prueba para entrar sin Google, solo en desarrollo
  lib/sender.ts    Remitente de los correos de cada empresa
  isolation.test.ts, tenancy.static.test.ts  Que una empresa nunca vea ni cambie lo de otra
  photos.ts, lib/photos.ts  Quién puede ver cada foto, y el enlace con que se abre (`/foto`, en http.ts)
  privacy.ts       Exportar los datos de la empresa; borrar los de una persona o una empresa (comandos internos)
  reminders.ts     Recordatorios de pago (correo y WhatsApp)
  lib/reminderEmail.ts  Diseño (HTML) del correo de recordatorio
  crons.ts         Tareas programadas: envía los recordatorios y borra rutas vencidas
  routes.ts        Rutas planeadas por la oficina
  visits.ts        Visitas de venta
  clientContacts.ts  Las personas de cada cliente: se guardan de visitas y entregas, y la oficina las corrige
  lib/contacts.ts  Reglas de un contacto: qué se pide de quien recibe y cuándo dos son la misma persona
  lib/visits.ts    Reglas de una visita (las mismas en el servidor y en el teléfono)
  lib/clientStatus.ts  Activo, inactivo o prospecto: la regla del tipo de cliente
  lib/due.ts       Fecha límite de pago y qué aviso toca cada día
src/
  pages/admin/     Entregas, Visitas, Rutas, Empleados, Clientes, Vehículos
  pages/admin/settings/  Configuración: Empresa, Usuarios, Recordatorios
  pages/login/     Entrar (/entrar), sin acceso y crear empresa
  pages/operator/  Página de los operadores (/operador)
  pages/public/    Sitio público: página de inicio, privacidad, términos, y su encabezado y pie
  pages/public/content.ts  Planes, precios, oferta, preguntas y número de WhatsApp del sitio
  components/RouteMap.tsx  Mapa de la ruta (Google Maps)
  components/RouteCard.tsx  "Tu ruta" en el teléfono del chofer y del vendedor
  components/Field*.tsx, Wizard*.tsx  Lo que comparten las pantallas del chofer y del vendedor: marco, inicio y asistentes
  components/Proof.tsx, CountChips.tsx  Mapa y fotos de un detalle; filtros con conteo de las listas
  lib/routeOrder.ts  Orden de las paradas de una ruta
  lib/geocode.ts   Búsqueda de direcciones (Google Places) para fijar la base
  lib/googleMaps.ts  Carga de Google Maps con la llave
  pages/field/     Inicio de la app del teléfono: lo de las entregas, lo de las visitas o las dos cosas
  pages/driver/    Lo de las entregas en el inicio y asistente de nueva entrega
  pages/DeliveryPage.tsx   Detalle de entrega (admin y chofer)
  lib/pdf.ts       Comprobante PDF
  lib/draft.ts     Borrador del asistente guardado en el teléfono
  components/ContactPicker.tsx  Elegir a una persona guardada del cliente o escribir una nueva (visitas y entregas)
  lib/useClientContacts.ts, lib/contacts.ts  Los contactos guardados en el teléfono y cómo los manejan los asistentes
  lib/outbox.ts    Entregas guardadas en el teléfono esperando subirse
  lib/OutboxProvider.tsx  Sube esas entregas cuando hay señal
  lib/sync.ts      Lo que comparten las dos colas de subida (fotos, reintentos)
  lib/useUploadQueue.ts  Cuándo corren las dos colas (al abrir, al volver la señal, cada medio minuto)
  pages/sales/     Lo de las visitas en el inicio (Nueva visita / Continuar visita), llegada y reporte de la visita
  pages/VisitPage.tsx      Detalle de visita (oficina y vendedor)
  lib/visitSteps.ts  Pasos de la llegada y del reporte de una visita, y qué pide cada uno
  lib/localVisit.ts  La visita en el teléfono: qué hace cada toque y qué falta subir
  lib/VisitsOutboxProvider.tsx  Guarda cada toque y sube las visitas cuando hay señal
  lib/visitUpload.ts  En qué orden sube una visita: horas, fotos, reporte
```
