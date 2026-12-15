import { Link } from "react-router-dom";
import { APP_NAME } from "../../lib/brand";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { FOUNDER_OFFER, LEGAL, MESSAGES, PLANS, pesos, WHATSAPP_DISPLAY } from "./content";
import styles from "./Legal.module.css";
import { PublicLayout, WhatsAppLink } from "./PublicLayout";

/**
 * Public terms of service (/terminos): what a company agrees to when it uses
 * the product. A draft written from how the product and the offer work; a
 * lawyer has to review it before it is relied on. Keep it saying the same as
 * the plans in `content.ts` and as the privacy page.
 */
export function TermsPage() {
  useDocumentTitle(`Términos y condiciones · ${APP_NAME}`);
  const offer = FOUNDER_OFFER.enabled;
  const prices = PLANS.map((p) => `${p.name}, ${pesos(p.monthly)} al mes`).join("; ");

  return (
    <PublicLayout>
      <main className={styles.page}>
        <div className={styles.doc}>
          <h1>Términos y condiciones</h1>
          <p className={styles.updated}>Última actualización: 01 de diciembre de 2026</p>

          <p className={styles.lead}>
            Estos términos son el acuerdo entre {APP_NAME} y la empresa que usa el servicio. En
            resumen: su empresa paga por los choferes y vendedores que usan la app, sus datos son
            suyos y se los puede llevar cuando quiera, y puede dejar el servicio sin penalización.
          </p>
          {LEGAL.name && (
            <p>
              {APP_NAME} es un servicio de {LEGAL.name}
              {LEGAL.address && <>, con domicilio en {LEGAL.address}</>}.
            </p>
          )}

          <h2>1. Aceptación</h2>
          <p>
            Al crear la cuenta de su empresa o al usar {APP_NAME}, su empresa acepta estos términos.
            Quien crea la cuenta declara que puede obligar a la empresa. Cada persona que entra a la
            app con una cuenta que su empresa dio de alta la usa bajo estos mismos términos.
          </p>

          <h2>2. El servicio</h2>
          <p>
            {APP_NAME} es una aplicación web para comprobar entregas con fotos, firma y ubicación,
            planear rutas, registrar visitas de venta y dar seguimiento a la cobranza. Se usa desde
            el navegador del teléfono y de la computadora. Las funciones que incluye cada plan son
            las que aparecen en <Link to={{ pathname: "/", hash: "#precios" }}>Precios</Link>.
          </p>
          <p>
            Algunas funciones están marcadas ahí como “en lanzamiento”: todavía no están disponibles
            y las entregamos conforme estén listas. Su empresa contrata el servicio por lo que ya
            funciona, no por una fecha de lanzamiento.
          </p>

          <h2>3. Cuentas y acceso</h2>
          <ul>
            <li>
              Se entra con una cuenta de Google. {APP_NAME} no guarda contraseñas: cuidar esa cuenta
              (su contraseña y la verificación en dos pasos) le toca a cada persona.
            </li>
            <li>
              El dueño y los administradores de su empresa deciden quién entra y con qué rol, y
              quitan el acceso a quien deja de trabajar con ustedes.
            </li>
            <li>
              Su empresa responde por lo que hagan en la app las personas a las que dio acceso.
            </li>
            <li>
              Un correo pertenece a una sola empresa dentro de {APP_NAME}.
            </li>
          </ul>

          <h2>4. Planes, precios y pago</h2>
          <ul>
            <li>
              Los planes vigentes son: {prices}. Los precios están en pesos mexicanos e incluyen
              IVA.
            </li>
            <li>
              Se paga por cada chofer o vendedor que usa la app. Cada plan incluye cierto número y
              los adicionales se cobran aparte, al precio que indica el plan. El administrador no
              cuenta y es gratis.
            </li>
            <li>
              El servicio se paga por adelantado, por mes o por año. El pago anual cobra menos meses
              de los doce, según el plan.
            </li>
            <li>
              Podemos cambiar los precios. Un cambio aplica a su empresa desde su siguiente periodo
              de pago y se lo avisamos con al menos 30 días de anticipación.
            </li>
            <li>
              Si un pago se atrasa, le avisamos antes de suspender el acceso. Sus datos se conservan
              durante la suspensión.
            </li>
          </ul>

          {offer && (
            <>
              <h2>5. Prueba gratis y precio de fundador</h2>
              <ul>
                <li>
                  Los clientes fundadores usan {APP_NAME} con todas sus funciones durante{" "}
                  {FOUNDER_OFFER.trialDays} días sin costo. Son {FOUNDER_OFFER.places} lugares.
                </li>
                <li>
                  El precio se acuerda antes de empezar. Al día {FOUNDER_OFFER.trialDays} su empresa
                  decide si continúa con ese precio o deja el servicio, sin compromiso y sin pagar
                  nada.
                </li>
                <li>
                  El precio de fundador no sube mientras su empresa mantenga el servicio activo y
                  al corriente. Los fundadores reciben sin costo adicional las funciones en
                  lanzamiento de su plan conforme estén listas.
                </li>
                <li>
                  A cambio, pedimos a los fundadores unos minutos a la semana para contarnos qué les
                  sirve y qué falta. Solo publicamos el testimonio de un cliente con su permiso.
                </li>
              </ul>

              <h2>6. Garantía de resultados</h2>
              <p>
                Si en sus primeros {FOUNDER_OFFER.trialDays} días de pago {APP_NAME} no le ayudó a
                resolver al menos un reclamo de entrega ni a cobrar más rápido, le devolvemos lo que
                pagó en ese periodo. Para pedirlo basta escribirnos dentro de esos días.
              </p>
            </>
          )}

          <h2>{offer ? 7 : 5}. Los datos de su empresa</h2>
          <ul>
            <li>
              Los datos que su equipo registra (clientes, entregas, fotos, firmas, visitas) son de
              su empresa. {APP_NAME} los usa solo para darle el servicio.
            </li>
            <li>
              Ante la ley mexicana de protección de datos, su empresa es la responsable de los datos
              personales de sus clientes y empleados, y {APP_NAME} los trata por cuenta de ella como
              encargado. A su empresa le toca informar a esas personas y contar con su
              consentimiento cuando la ley lo pida, por ejemplo para enviarles avisos por WhatsApp.
            </li>
            <li>
              Qué guardamos, con qué proveedores, quién lo ve y cómo se protege está en{" "}
              <Link to="/privacidad">Privacidad y manejo de datos</Link>, que forma parte de estos
              términos.
            </li>
          </ul>

          <h2>{offer ? 8 : 6}. Uso aceptable</h2>
          <p>Su empresa se compromete a no usar {APP_NAME} para:</p>
          <ul>
            <li>registrar información falsa o entregas que no ocurrieron;</li>
            <li>
              enviar avisos a personas que no aceptaron recibirlos, o mensajes que no sean sobre sus
              propias entregas y cobros;
            </li>
            <li>seguir la ubicación de una persona sin que lo sepa;</li>
            <li>
              intentar ver datos de otra empresa, burlar los controles de acceso o sobrecargar el
              servicio;
            </li>
            <li>revender el servicio o copiarlo.</li>
          </ul>
          <p>
            Podemos suspender una cuenta que incumpla esto. Salvo en casos graves, avisamos antes y
            damos oportunidad de corregirlo.
          </p>

          <h2>{offer ? 9 : 7}. Disponibilidad y soporte</h2>
          <p>
            Trabajamos para que el servicio esté disponible todo el tiempo, pero no garantizamos que
            nunca falle: depende de proveedores de internet y de nube que no controlamos. La app
            guarda las entregas y las visitas en el teléfono cuando no hay señal y las sube después.
            Damos soporte por WhatsApp en días y horas hábiles.
          </p>

          <h2>{offer ? 10 : 8}. Cancelación y fin del servicio</h2>
          <ul>
            <li>
              Su empresa puede cancelar cuando quiera, avisándonos. El servicio sigue activo hasta
              el final del periodo ya pagado; los pagos hechos no se reembolsan, salvo lo que dice
              la garantía de resultados.
            </li>
            <li>
              Antes de irse, el dueño o un administrador puede descargar todos los datos y las fotos
              de la empresa desde Configuración. Si lo pide, le entregamos esa exportación.
            </li>
            <li>
              Después borramos de la plataforma los datos y las fotos de su empresa. Los respaldos
              se eliminan al cumplir su periodo de retención.
            </li>
            <li>
              Podemos dar por terminado el servicio a una empresa que incumpla estos términos o deje
              de pagar, con aviso previo y dándole tiempo para exportar sus datos.
            </li>
          </ul>

          <h2>{offer ? 11 : 9}. Responsabilidad</h2>
          <p>
            {APP_NAME} es una herramienta para documentar entregas y visitas. El comprobante que
            produce (fotos, firma, ubicación y hora) es evidencia de lo que su equipo registró; no
            garantizamos el resultado de un reclamo, de una cobranza o de un juicio. La ubicación
            depende del GPS del teléfono y puede tener un margen de error.
          </p>
          <p>
            Hasta donde la ley lo permite, nuestra responsabilidad total frente a su empresa se
            limita a lo que pagó por el servicio en los doce meses anteriores al hecho que origina
            el reclamo, y no respondemos por ganancias que su empresa haya dejado de obtener.
          </p>

          <h2>{offer ? 12 : 10}. Cambios a estos términos</h2>
          <p>
            Podemos actualizar estos términos. La fecha de arriba indica la versión vigente. Si un
            cambio reduce sus derechos, avisamos al dueño de la cuenta con al menos 30 días de
            anticipación; seguir usando el servicio después de esa fecha significa aceptarlo.
          </p>

          <h2>{offer ? 13 : 11}. Ley aplicable</h2>
          <p>
            Estos términos se rigen por las leyes de los Estados Unidos Mexicanos. Cualquier
            desacuerdo que no podamos resolver hablando se somete a los tribunales competentes del
            estado de Quintana Roo.
          </p>

          <h2>{offer ? 14 : 12}. Contacto</h2>
          <p>
            Para cualquier duda sobre estos términos, escríbanos por WhatsApp al{" "}
            <WhatsAppLink message={MESSAGES.terms}>{WHATSAPP_DISPLAY}</WhatsAppLink>
            {LEGAL.email && (
              <>
                {" "}
                o al correo <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
              </>
            )}
            .
          </p>
        </div>
      </main>
    </PublicLayout>
  );
}
