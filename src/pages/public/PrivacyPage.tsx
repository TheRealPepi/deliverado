import type { ReactNode } from "react";
import { APP_NAME } from "../../lib/brand";
import styles from "./Legal.module.css";
import { PublicLayout } from "./PublicLayout";

/**
 * Public privacy page (/privacidad): what the platform stores, where, who sees
 * it and how it's protected. Anyone can open it without signing in, to send to
 * a prospect or their lawyer. Keep it true: update it when the data, the
 * providers or the practices change.
 */
export function PrivacyPage() {

  return (
    <PublicLayout>
      <main className={styles.page}>
        <div className={styles.doc}>
          <h1>Privacidad y manejo de datos</h1>
          <p className={styles.updated}>Última actualización: 03 de diciembre de 2026</p>

          <p className={styles.lead}>
            Los datos de cada empresa solo los ven las personas a quienes esa empresa da acceso, y los
            usamos únicamente para darle el servicio: no los vendemos, no los compartimos para
            publicidad y no los usamos para nada más.
          </p>
          <p>
            En términos de la Ley Federal de Protección de Datos Personales en Posesión de los
            Particulares, cada empresa que usa {APP_NAME} es la <strong>responsable</strong> de los
            datos de sus clientes y empleados, y {APP_NAME} los trata por cuenta de ella como{" "}
            <strong>encargado</strong>. Esta página describe cómo funciona la plataforma hoy.
          </p>

          <h2>Qué datos guarda {APP_NAME}</h2>
          <p>
            Solo lo que el equipo de su empresa registra en la app para comprobar entregas, planear
            rutas, dar seguimiento a visitas y recordar pagos.
          </p>
          <Table
            head={["Qué", "Qué datos incluye", "Quién lo registra"]}
            rows={[
              ["Usuarios", "Nombre y correo de la cuenta de Google, y su rol", "Su administrador"],
              [
                "Clientes",
                "Nombre del negocio, contacto, teléfono, dirección, correo, WhatsApp, notas, días de crédito y ubicación en el mapa",
                "Oficina, choferes y vendedores",
              ],
              [
                "Contactos de cada cliente",
                "Nombre, puesto, WhatsApp y foto de la tarjeta de presentación",
                "Choferes y vendedores",
              ],
              [
                "Entregas",
                "Cliente, números y fotos de facturas, fotos de la mercancía, nombre y foto de quien recibe, firma, ubicación GPS, vehículo, forma de pago, notas, chofer y hora",
                "Choferes",
              ],
              [
                "Visitas de venta",
                "Cliente o prospecto, foto de la fachada, con quién se habló, resultado, monto del pedido, próximo paso, ubicación GPS y horas",
                "Vendedores",
              ],
              ["Rutas", "Paradas y a quién se asignaron", "Oficina"],
              [
                "Avisos de pago",
                "A qué correo o WhatsApp se envió, números de factura, fecha límite y si se entregó",
                "La app, automáticamente",
              ],
              [
                "Su empresa",
                "Nombre, logo, zona horaria, configuración y la llave de su cuenta de WhatsApp Business",
                "Su administrador",
              ],
            ]}
          />
          <p>
            Lo que <strong>no</strong> guardamos: contraseñas (el acceso es con Google), datos de
            tarjetas o cuentas bancarias, importes de facturas, ni la ubicación continua del personal.
            El GPS se toma solo en el momento de registrar una entrega o una visita, nunca en segundo
            plano con la app cerrada.
          </p>

          <h2>Dónde se guardan y qué proveedores intervienen</h2>
          <p>
            Los datos y las fotos se guardan en Convex, en servidores de Estados Unidos; otros cinco
            proveedores reciben solo lo que necesitan para su tarea.
          </p>
          <Table
            head={["Proveedor", "Para qué", "Qué datos recibe", "Ubicación"]}
            rows={[
              [
                "Convex",
                "Base de datos y archivos (fotos y firmas)",
                "Todos los datos de la tabla anterior",
                "Estados Unidos",
              ],
              [
                "Netlify",
                "Publica la aplicación web",
                "Ninguno de sus registros; solo datos técnicos de cada visita a la página, como la dirección IP",
                "Red global",
              ],
              [
                "Google",
                "Inicio de sesión, mapas y búsqueda de direcciones",
                "Nombre y correo de cada usuario; las direcciones que se buscan en el mapa",
                "Estados Unidos y red global",
              ],
              [
                "OpenStreetMap",
                "El mapa pequeño en el detalle de una entrega o visita",
                "Las coordenadas que muestra ese mapa y la dirección IP de quien lo ve",
                "Reino Unido y red global",
              ],
              [
                "Resend",
                "Envío de avisos de pago por correo",
                "Correo del cliente, nombre del cliente y de su empresa, números de factura y fecha límite",
                "Estados Unidos",
              ],
              [
                "Meta (WhatsApp)",
                "Envío de avisos de pago por WhatsApp, desde la cuenta de WhatsApp Business de su empresa",
                "Número de WhatsApp del cliente, su nombre, números de factura y fecha límite",
                "La cuenta de su empresa con Meta",
              ],
            ]}
          />
          <p>
            Estos proveedores actúan como subencargados: procesan los datos solo para prestar su
            servicio, no para fines propios. Los avisos por correo y WhatsApp se envían únicamente si
            su empresa los activa. Toda la información viaja cifrada (HTTPS) entre los teléfonos, las
            computadoras y los servidores, y Convex la guarda cifrada en disco.
          </p>

          <h2>Quién puede ver los datos</h2>
          <p>
            Solo entran las cuentas de Google que su administrador da de alta, y cada una ve
            únicamente lo que su rol necesita.
          </p>
          <p>
            <strong>Otras empresas no ven nada suyo.</strong> Varias empresas usan la misma
            instalación, pero cada registro lleva la marca de su empresa, y cada función del servidor
            revisa, antes de leer o guardar, a qué empresa pertenece quien la llama. Tenemos pruebas
            automáticas que intentan leer y cambiar datos de una empresa desde otra; si alguna falla,
            la nueva versión no se publica.
          </p>
          <p>
            <strong>Dentro de su empresa, cada quien ve lo de su rol:</strong>
          </p>
          <Table
            head={["Rol", "Qué puede ver y hacer"]}
            rows={[
              [
                "Dueño y administrador",
                "Todo, incluidos los usuarios, la configuración de la empresa y la exportación de datos",
              ],
              [
                "Oficina",
                "Entregas, visitas, rutas, clientes, vehículos y pagos; no la configuración",
              ],
              [
                "Chofer",
                "Sus propias entregas y sus rutas; la lista de clientes y sus contactos, sin los datos de facturación ni de cobranza",
              ],
              [
                "Vendedor",
                "Sus propias visitas y sus rutas; la lista de clientes y sus contactos, sin los datos de facturación ni de cobranza",
              ],
            ]}
          />
          <p>
            Al quitar a un usuario o cambiar su rol, el cambio aplica en su siguiente acción: el
            servidor revisa el acceso en cada consulta.
          </p>
          <p>
            <strong>Nosotros, como operadores.</strong> Las personas de {APP_NAME} que administran la
            plataforma pueden técnicamente consultar la base de datos, como en cualquier servicio en la
            nube. Solo lo hacemos para dar soporte o resolver una falla, a petición de su empresa, y
            ese compromiso queda en el contrato de encargado.
          </p>
          <p>
            Para dar soporte, una persona autorizada de {APP_NAME} puede entrar a su empresa en la app.
            Entra con su propio nombre, nunca como uno de sus usuarios, por un máximo de una hora y en
            modo solo lectura; para hacer un cambio tiene que indicarlo aparte, con el motivo. No puede
            registrar entregas ni visitas, cambiar usuarios, enviar mensajes de prueba ni exportar los
            datos. El dueño y los administradores ven quién entró, cuándo, por qué y si pudo hacer
            cambios en Configuración → Empresa → Accesos de soporte.
          </p>
          <p>
            Si preparamos la cuenta antes de entregarla, al entregarla borramos los clientes de ejemplo
            y las entregas, visitas, rutas y contactos de prueba.
          </p>

          <h2>Cómo se protegen</h2>
          <p>
            La protección descansa en el inicio de sesión con Google, el cifrado y reglas de acceso que
            el servidor aplica en cada consulta.
          </p>
          <ul>
            <li>
              <strong>Sin contraseñas propias.</strong> Se entra con una cuenta de Google, así que
              aplican sus controles: verificación en dos pasos y alertas de acceso. Recomendamos que
              su empresa active la verificación en dos pasos para todo su personal.
            </li>
            <li>
              <strong>Cifrado</strong> en tránsito (HTTPS) y en disco.
            </li>
            <li>
              <strong>Fotos solo con sesión.</strong> Cada foto y firma (facturas, quien recibe,
              tarjetas, fachadas) exige una sesión de su empresa con permiso para ver ese registro. Un
              enlace reenviado no abre, y el navegador no guarda las fotos en caché.
            </li>
            <li>
              <strong>El navegador también protege la app.</strong> Bloquea código de otros sitios,
              que la app se muestre dentro de otra página y el uso del micrófono.
            </li>
            <li>
              <strong>Secretos aparte.</strong> La llave de su cuenta de WhatsApp Business se guarda
              separada del resto de la configuración y la app nunca la vuelve a mostrar.
            </li>
            <li>
              <strong>Nadie envía correos a nombre de su empresa.</strong> El dominio desde el que
              salen sus avisos solo lo configuramos nosotros, una vez verificado que es suyo.
            </li>
            <li>
              <strong>Comprobantes que no se alteran.</strong> Una entrega firmada y una visita
              terminada no se pueden editar después.
            </li>
            <li>
              <strong>Sin rastreadores.</strong> La app no lleva publicidad, analítica de terceros ni
              registros con datos personales.
            </li>
          </ul>

          <h2>Los teléfonos de choferes y vendedores</h2>
          <p>
            Para funcionar sin señal, la app guarda en el teléfono una copia de lo mínimo para
            trabajar, y la borra al cerrar sesión.
          </p>
          <ul>
            <li>
              <strong>Qué se guarda en el teléfono:</strong> la lista de clientes con sus contactos
              (nombre, puesto y WhatsApp), los vehículos, las rutas del usuario y las entregas o
              visitas que todavía no se suben, con sus fotos. Los datos de facturación y cobranza de
              los clientes nunca se guardan en los teléfonos.
            </li>
            <li>
              <strong>Al cerrar sesión</strong> se borra esa copia. Las entregas que aún no se suben se
              conservan para no perder un comprobante, y solo las sube la misma persona al volver a
              entrar.
            </li>
            <li>
              <strong>Las computadoras de la oficina</strong> no guardan datos en el equipo: todo se
              consulta en línea.
            </li>
            <li>
              <strong>Si se pierde un teléfono,</strong> su administrador quita al usuario en
              Configuración → Usuarios y desde ese momento el servidor le niega el acceso. La copia
              que ya estaba en el teléfono queda protegida por el bloqueo de pantalla del equipo, así
              que recomendamos exigir PIN o huella en los teléfonos de trabajo.
            </li>
          </ul>

          <h2>Cuánto tiempo se guardan, exportación y borrado</h2>
          <p>
            Los comprobantes se guardan mientras su empresa use el servicio, y al terminar borramos
            todos sus datos.
          </p>
          <ul>
            <li>
              <strong>Entregas, visitas y sus fotos:</strong> se conservan mientras su empresa esté
              activa, porque son su comprobante ante clientes y para cobranza.
            </li>
            <li>
              <strong>Rutas:</strong> se borran solas 30 días después de vencer.
            </li>
            <li>
              <strong>Contactos de clientes:</strong> la oficina puede corregirlos o quitarlos en
              cualquier momento desde la página del cliente.
            </li>
            <li>
              <strong>Exportar:</strong> el dueño o un administrador descarga en Configuración →
              Empresa todos los datos de la empresa y todas sus fotos en un solo archivo .zip, con
              tablas en CSV y JSON. La oficina también descarga las entregas de cualquier periodo en
              Excel (CSV) y el comprobante de cada entrega en PDF.
            </li>
            <li>
              <strong>Al terminar el servicio:</strong> les entregamos la exportación completa y
              después borramos de la plataforma todos los datos y fotos de su empresa, sin tocar los de
              otras empresas. Los respaldos se eliminan al cumplir su periodo de retención.
            </li>
            <li>
              <strong>Derechos ARCO:</strong> si una persona pide cancelar sus datos (por ejemplo,
              alguien que recibió una entrega), su empresa nos lo indica y borramos su nombre, contacto
              y fotos de todas sus entregas y visitas, conservando el resto del registro que su empresa
              necesite para su contabilidad. Quitar a una persona de la lista de contactos en la app
              no borra lo que quedó en entregas y visitas anteriores: para eso es esta solicitud.
            </li>
          </ul>
        </div>
      </main>
    </PublicLayout>
  );
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
