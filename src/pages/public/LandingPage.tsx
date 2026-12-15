import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  BellIcon,
  CameraIcon,
  CashIcon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  CloseIcon,
  CloudOffIcon,
  FileIcon,
  GiftIcon,
  LockIcon,
  PenIcon,
  PinIcon,
  ShieldIcon,
  UploadIcon,
  UsersIcon,
  WhatsAppIcon,
} from "../../components/Icons";
import { APP_NAME, APP_TAGLINE } from "../../lib/brand";
import {
  annualPrice,
  FAQ,
  FOUNDER_OFFER,
  MESSAGES,
  pesos,
  PLANS,
  PRICING_NOTE,
  UPCOMING_NOTE,
  WHATSAPP_DISPLAY,
  type Plan,
} from "./content";
import { DemoVideo } from "./DemoVideo";
import styles from "./Landing.module.css";
import { PublicLayout, WhatsAppLink } from "./PublicLayout";

/**
 * The public home page (`/` for who isn't signed in): what the product solves,
 * how it works, what it costs and how to start. Its words follow the sales
 * presentation; the prices, the launch offer and the questions come from
 * `content.ts`. The screens it shows are drawn here with sample data, not
 * screenshots, except in the demo video, which shows the app itself with a made-up
 * company. Nothing is loaded from another site.
 */
export function LandingPage() {
  const offer = FOUNDER_OFFER.enabled;
  const startLabel = offer ? `Prueba ${FOUNDER_OFFER.trialDays} días gratis` : "Solicita una demo";

  return (
    <PublicLayout>
      <main>
        <section className={styles.hero}>
          <div className={styles.heroInner}>
            <div>
              <p className={styles.heroTag}>{APP_TAGLINE}</p>
              <h1>
                ¿Tu cliente dice <span className={styles.quote}>“no me llegó”</span>?
              </h1>
              <p className={styles.heroLead}>
                Comprueba cada entrega con fotos, firma y ubicación. Genera rutas inteligentes, cobra a tiempo y crece tu negocio.
              </p>
              <div className={styles.heroActions}>
                <WhatsAppLink message={MESSAGES.trial} className={`btn btn-lg ${styles.cta}`}>
                  <WhatsAppIcon size={20} />
                  {startLabel}
                </WhatsAppLink>
                <Link
                  to={{ pathname: "/", hash: "#precios" }}
                  className={`btn btn-lg ${styles.ctaGhost}`}
                >
                  Ver planes
                </Link>
              </div>
              <ul className={styles.heroPoints}>
                <li>
                  <CheckIcon size={16} /> Se aprende en 5 minutos
                </li>
                <li>
                  <CheckIcon size={16} /> Funciona sin señal
                </li>
                <li>
                  <CheckIcon size={16} /> Soporte gratuito
                </li>
                <li>
                  <CheckIcon size={16} /> Úsala hoy mismo
                </li>
                <li>
                  <CheckIcon size={16} /> Sin integraciones complicadas
                </li>
              </ul>
            </div>
            <PhoneMock />
          </div>
        </section>

        <section id="video" className={styles.section}>
          <div className={styles.inner}>
            <p className={styles.eyebrow}>Míralo en acción</p>
            <h2>
              {APP_NAME} <em>en minuto y medio</em>
            </h2>
            <p className={styles.lead}>
              De la entrega en la calle al comprobante en la oficina, en la app real.
            </p>
            <DemoVideo />
          </div>
        </section>

        <section className={`${styles.section} ${styles.flush}`}>
          <div className={styles.inner}>
            <p className={styles.eyebrow}>El problema</p>
            <h2>
              Lo que pierdes hoy <em>sin darte cuenta</em>
            </h2>
            <div className={styles.problems}>
              {PROBLEMS.map((p) => (
                <article key={p.title} className={styles.problem}>
                  <h3>{p.title}</h3>
                  <p>{p.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="como-funciona" className={`${styles.section} ${styles.flush}`}>
          <div className={styles.inner}>
            <div className={styles.how}>
              <p className={styles.eyebrow}>Cómo funciona</p>
              <h2>Con {APP_NAME}, cada entrega queda comprobada en 1 minuto</h2>
              <ol className={styles.steps}>
                {STEPS.map((step, i) => (
                  <li key={step.title}>
                    <span className={styles.stepIcon}>{step.icon}</span>
                    <h3>
                      {i + 1}. {step.title}
                    </h3>
                    <p>{step.text}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section id="funciones" className={styles.section}>
          <div className={styles.inner}>
            <p className={styles.eyebrow}>Funciones</p>
            <h2>
              Lo que pasa en la calle, <em>a la vista de la oficina</em>
            </h2>

            <div className={styles.spotlight}>
              <div>
                <span className={styles.badge}>Nuevo · Rutas inteligentes</span>
                <h3>La mejor ruta del día, en el teléfono del chofer</h3>
                <Checks
                  items={[
                    <>
                      Marcas los clientes del día y la app <strong>ordena las paradas</strong>.
                    </>,
                    <>
                      Un <strong>chofer nuevo</strong> llega a cada cliente sin conocer la zona.
                    </>,
                    <>
                      Menos vueltas: <strong>ahorras tiempo y gasolina</strong>.
                    </>,
                  ]}
                />
              </div>
              <div className={styles.visual}>
                <RouteMock />
              </div>
            </div>

            <div className={`${styles.spotlight} ${styles.reverse}`}>
              <div>
                <h3>Todas las entregas en un panel, por chofer y por día</h3>
                <Checks
                  items={[
                    <>
                      Busca por <strong>fecha, chofer, cliente, factura o pago</strong>.
                    </>,
                    <>
                      Abre cada entrega con sus <strong>fotos, su firma y su ubicación</strong> en
                      el mapa.
                    </>,
                    <>
                      Descarga el <strong>comprobante en PDF</strong> o la lista completa en Excel.
                    </>,
                  ]}
                />
              </div>
              <div className={styles.visual}>
                <PanelMock />
              </div>
            </div>

            <div className={styles.features}>
              {FEATURES.map((f) => (
                <article key={f.title} className={styles.feature}>
                  <span className={styles.featureIcon}>{f.icon}</span>
                  <h3>
                    {f.title}
                    {f.upcoming && "*"}
                  </h3>
                  <p>{f.text}</p>
                </article>
              ))}
            </div>
            <p className={styles.note}>* Funciones en lanzamiento durante 2027.</p>
          </div>
        </section>

        <section className={`${styles.section} ${styles.tinted}`}>
          <div className={styles.inner}>
            <p className={styles.eyebrow}>Antes y después</p>
            <h2>
              Del papel y el WhatsApp <em>a la evidencia</em>
            </h2>
            <table className={styles.compare}>
              <thead>
                <tr>
                  <td />
                  <th scope="col" className={styles.before}>
                    Hoy, con papel y WhatsApp
                  </th>
                  <th scope="col" className={styles.after}>
                    Con {APP_NAME}
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON.map((row) => (
                  <tr key={row.topic}>
                    <th scope="row">{row.topic}</th>
                    <td data-label="Hoy">{row.before}</td>
                    <td data-label={`Con ${APP_NAME}`}>{row.after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className={styles.trust}>
              <li>
                <strong>Fácil de usar:</strong> se aprende en 5 minutos
              </li>
              <li>
                <strong>Nosotros la instalamos</strong> y capacitamos a tu equipo
              </li>
              <li>
                <strong>Hecha en México</strong> para negocios como el tuyo
              </li>
            </ul>
          </div>
        </section>

        <section id="precios" className={styles.section}>
          <div className={styles.inner}>
            <p className={styles.eyebrow}>Planes</p>
            <h2>
              Elige el plan para <em>tu equipo</em>
            </h2>
            <p className={styles.lead}>
              Pagas por cada chofer o vendedor que usa la app. El administrador no cuenta y es
              gratis.
            </p>
            <div className={styles.plans}>
              {PLANS.map((plan) => (
                <PlanCard key={plan.id} plan={plan} />
              ))}
            </div>
            <div className={styles.returns}>
              <p>
                <strong>Una sola entrega en disputa de $2,000</strong> paga 5 meses del plan
                Básico.
              </p>
              <p>
                <strong>Una factura vencida cobrada al mes</strong> y el plan Pro ya se pagó
                solo.
              </p>
            </div>
            <div className={styles.banner}>
              <ShieldIcon size={40} />
              <div>
                <strong>Un cliente perdido por una disputa de mercancía no tiene precio.</strong>
                <p>
                  Tus clientes merecen entregas claras: con evidencia en cada entrega, la confianza
                  no se discute.
                </p>
              </div>
            </div>
            <p className={styles.note}>{PRICING_NOTE}</p>
            <p className={styles.note}>* {UPCOMING_NOTE}</p>
          </div>
        </section>

        {offer && <FounderOffer />}

        <section className={styles.section}>
          <div className={styles.inner}>
            <p className={styles.eyebrow}>Seguridad y privacidad</p>
            <h2>
              Tus datos son <em>tuyos</em>
            </h2>
            <div className={styles.security}>
              {SECURITY.map((item) => (
                <article key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              ))}
            </div>
            <p className={styles.more}>
              <Link to="/privacidad">Lee cómo guardamos y protegemos tus datos</Link>
            </p>
          </div>
        </section>

        <section id="preguntas" className={`${styles.section} ${styles.tinted}`}>
          <div className={`${styles.inner} ${styles.narrow}`}>
            <p className={styles.eyebrow}>Preguntas</p>
            <h2>Lo que nos preguntan antes de empezar</h2>
            <div className={styles.faq}>
              {FAQ.filter((q) => offer || !q.offerOnly).map((q) => (
                <details key={q.question}>
                  <summary>
                    {q.question}
                    <ChevronDownIcon size={20} />
                  </summary>
                  <p>{q.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.closing}>
          <div className={styles.inner}>
            <h2>{APP_TAGLINE}</h2>
            <p>
              {offer
                ? "Pruébala con tu equipo sin pagar nada. Escríbenos y te decimos cómo empezar."
                : "Escríbenos y te mostramos cómo funciona con tu equipo."}
            </p>
            <WhatsAppLink message={MESSAGES.trial} className={`btn btn-lg ${styles.cta}`}>
              <WhatsAppIcon size={20} />
              Escríbenos por WhatsApp
            </WhatsAppLink>
            <p className={styles.closingNumber}>WhatsApp {WHATSAPP_DISPLAY}</p>
          </div>
        </section>
      </main>
    </PublicLayout>
  );
}

const PROBLEMS = [
  {
    title: "“No me llegó”",
    text: "El cliente reclama y no tienes cómo comprobar la entrega. Terminas reponiendo la mercancía.",
  },
  {
    title: "“Faltaron cajas”",
    text: "No sabes si fue el surtido, el chofer o el cliente. Nadie se hace responsable.",
  },
  {
    title: "“Luego te pago”",
    text: "Las facturas a crédito se olvidan y la cobranza depende de que alguien se acuerde.",
  },
];

const STEPS = [
  {
    title: "Fotos",
    text: "Mercancía, quien recibe o su gafete, y factura",
    icon: <CameraIcon size={24} />,
  },
  { title: "Firma", text: "El cliente firma en el celular", icon: <PenIcon size={24} /> },
  {
    title: "Ubicación",
    text: "Lugar, fecha y hora se guardan solos",
    icon: <PinIcon size={24} />,
  },
  { title: "Cobro", text: "Contado o crédito, con recordatorio", icon: <CashIcon size={24} /> },
];

/** `upcoming`: what the sales presentation marks as launching during 2027. */
const FEATURES: { title: string; text: string; icon: ReactNode; upcoming?: boolean }[] = [
  {
    title: "Funciona sin señal",
    text: "El chofer registra la entrega aunque no haya internet. Se sube sola cuando vuelve la señal.",
    icon: <CloudOffIcon size={22} />,
  },
  {
    title: "Comprobante en PDF",
    text: "Fotos, firma, lugar y hora en un documento listo para enviar cuando hay un reclamo.",
    icon: <FileIcon size={22} />,
  },
  {
    title: "Recordatorios de pago",
    text: "Avisos automáticos al cliente, por correo o WhatsApp, antes de que venza su factura a crédito.",
    icon: <BellIcon size={22} />,
    upcoming: true,
  },
  {
    title: "Visitas de vendedores",
    text: "Cada visita queda con su foto, su ubicación, con quién se habló y en qué quedó.",
    icon: <UsersIcon size={22} />,
    upcoming: true,
  },
  {
    title: "Tus clientes, en orden",
    text: "Carga tu lista desde Excel. Los clientes nuevos se agregan solos con su primera entrega.",
    icon: <UploadIcon size={22} />,
  },
  {
    title: "Cada quien con su acceso",
    text: "Dueño, oficina, chofer y vendedor: cada persona ve solo lo que su trabajo necesita.",
    icon: <LockIcon size={22} />,
  },
];

const COMPARISON = [
  {
    topic: "Reclamo de entrega",
    before: "Horas buscando la factura firmada",
    after: "Lo resuelves en 1 minuto con la evidencia",
  },
  {
    topic: "Faltantes",
    before: "Palabra del chofer contra la del cliente",
    after: "Foto de la mercancía en el lugar",
  },
  {
    topic: "Cobranza a crédito",
    before: "Depende de que alguien se acuerde",
    after: "Recordatorios automáticos al cliente",
  },
  {
    topic: "Rutas del día",
    before: "Cada chofer decide por dónde irse",
    after: "La app ordena las paradas y abre Google Maps",
  },
  {
    topic: "Control del equipo",
    before: "No sabes dónde ni cuándo entregaron",
    after: "Todo en un panel, por chofer y por día",
  },
];

/** Each one is a promise the privacy page makes: keep them saying the same. */
const SECURITY = [
  {
    title: "Cada empresa ve solo lo suyo",
    text: "Tus datos los ven únicamente las personas a quienes tú das acceso, cada una según su rol.",
  },
  {
    title: "Fotos y firmas protegidas",
    text: "Cada foto y cada firma se abre solo con una sesión de tu empresa. Un enlace reenviado no abre.",
  },
  {
    title: "Te los llevas cuando quieras",
    text: "Descargas todos tus datos y tus fotos en un solo archivo, en cualquier momento.",
  },
  {
    title: "Sin publicidad ni rastreadores",
    text: "No vendemos tus datos ni los usamos para publicidad. La app no lleva analítica de terceros.",
  },
];

function Checks({ items }: { items: ReactNode[] }) {
  return (
    <ul className={styles.checks}>
      {items.map((item, i) => (
        <li key={i}>
          <span className={styles.tick}>
            <CheckIcon size={14} strokeWidth={3} />
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function PlanCard({ plan }: { plan: Plan }) {
  const drivers = plan.includedDrivers === 1 ? "1 chofer" : `${plan.includedDrivers} choferes`;
  const free = plan.freeMonths === 1 ? "1 mes gratis" : `${plan.freeMonths} meses gratis`;
  const look = plan.featured ? styles.planFeatured : plan.id === "empresarial" ? styles.planDark : "";
  return (
    <article className={`${styles.plan} ${look}`}>
      {plan.featured && <span className={styles.planBadge}>Más elegido</span>}
      <h3>{plan.name}</h3>
      <p className={styles.planTagline}>{plan.tagline}</p>
      <p className={styles.price}>
        <span className={styles.amount}>{pesos(plan.monthly)}</span>
        /mes
      </p>
      <div className={styles.planDrivers}>
        <UsersIcon size={26} />
        <div>
          <strong>Incluye {drivers}</strong>
          <span>Chofer extra: {pesos(plan.extraDriver)}/mes</span>
        </div>
      </div>
      <p className={styles.planAnnual}>
        <strong>Anual: {pesos(annualPrice(plan))}</strong>
        <span className={styles.pill}>{free}</span>
      </p>
      <ul className={styles.planFeatures}>
        {plan.features.map((f) => (
          <li key={f.lead ?? f.text} className={f.included ? undefined : styles.excluded}>
            <span className={styles.tick}>
              {f.included ? (
                <CheckIcon size={13} strokeWidth={3} />
              ) : (
                <CloseIcon size={12} strokeWidth={3} />
              )}
            </span>
            <span>
              {!f.included && <span className={styles.srOnly}>No incluye: </span>}
              {f.lead && <strong>{f.lead}</strong>}
              {f.lead && f.text ? " " : ""}
              {f.text}
              {f.upcoming && "*"}
            </span>
          </li>
        ))}
      </ul>
      <WhatsAppLink message={MESSAGES.plan(plan.name)} className={`btn btn-lg ${styles.planButton}`}>
        Elegir {plan.name}
      </WhatsAppLink>
    </article>
  );
}

function FounderOffer() {
  const { trialDays, places, receives, asks, guarantee, steps } = FOUNDER_OFFER;
  return (
    <section id="oferta" className={`${styles.section} ${styles.offer}`}>
      <div className={styles.inner}>
        <p className={styles.eyebrow}>Oferta de lanzamiento</p>
        <h2>
          {trialDays} días gratis. <em>Solo {places} lugares de fundador.</em>
        </h2>
        <p className={styles.lead}>
          Pruébala con tu equipo sin pagar nada. Acordamos tu precio desde hoy y decides al día{" "}
          {trialDays}.
        </p>

        <div className={styles.offerCards}>
          <article className={styles.offerCard}>
            <h3>
              <GiftIcon size={24} /> Lo que recibes como fundador
            </h3>
            <dl className={styles.receives}>
              {receives.map((r) => (
                <div key={r.what}>
                  <dt>{r.what}</dt>
                  <dd>{r.value}</dd>
                </div>
              ))}
              <div className={styles.total}>
                <dt>Tu inversión para empezar</dt>
                <dd>$0</dd>
              </div>
            </dl>
          </article>
          <article className={styles.offerCard}>
            <h3>
              <ClockIcon size={24} /> Lo único que te pedimos
            </h3>
            {asks.map((a) => (
              <p key={a.lead}>
                <strong>{a.lead}</strong> {a.text}
              </p>
            ))}
          </article>
        </div>

        <div className={styles.banner}>
          <ShieldIcon size={40} />
          <div>
            <strong>Garantía de resultados</strong>
            <p>{guarantee}</p>
          </div>
        </div>

        <ol className={styles.offerSteps}>
          {steps.map((step, i) => (
            <li key={step}>
              <span>{i + 1}</span>
              {step}
            </li>
          ))}
        </ol>

        <div className={styles.reserve}>
          <strong>Aparta tu lugar de fundador</strong>
          <WhatsAppLink message={MESSAGES.founder} className={`btn btn-lg ${styles.reserveButton}`}>
            <WhatsAppIcon size={20} />
            WhatsApp {WHATSAPP_DISPLAY}
          </WhatsAppLink>
        </div>
      </div>
    </section>
  );
}

/** The sample day of the sales presentation, on the driver's home screen. */
const SAMPLE = [
  { client: "Hotel Mar Azul", invoice: "A-1042", time: "10:15", driver: "Luis", paid: true, ok: true },
  {
    client: "Restaurante La Palapa",
    invoice: "A-1043",
    time: "10:50",
    driver: "Luis",
    paid: false,
    ok: true,
  },
  { client: "Café del Centro", invoice: "A-1044", time: "11:30", driver: "Marta", paid: true, ok: false },
  { client: "Tienda Don Beto", invoice: "A-1045", time: "12:05", driver: "Marta", paid: false, ok: true },
];

function Status({ ok }: { ok: boolean }) {
  return (
    <span className={`${styles.status} ${ok ? styles.statusOk : styles.statusWarn}`}>
      {ok ? "Entrega exitosa" : "Mercancía faltante"}
    </span>
  );
}

/** A drawing of the app for who can see it; the text beside it says the same. */
function PhoneMock() {
  return (
    <div className={styles.phoneWrap} aria-hidden="true">
      <div className={styles.phone}>
        <div className={styles.phoneScreen}>
          <div className={styles.phoneTop}>
            <strong>Distribuidora Ejemplo</strong>
            <span>Luis · Chofer</span>
          </div>
          <div className={styles.phoneBody}>
            <div className={styles.phoneTitle}>Mis entregas de hoy</div>
            {SAMPLE.map((d) => (
              <div key={d.invoice} className={styles.delivery}>
                <strong>{d.client}</strong>
                <span>
                  Factura {d.invoice} · {d.time}
                </span>
                <Status ok={d.ok} />
              </div>
            ))}
          </div>
          <div className={styles.fab}>+ Nueva entrega</div>
        </div>
      </div>
    </div>
  );
}

function PanelMock() {
  return (
    <div className={styles.panel} aria-hidden="true">
      <div className={styles.panelBar}>
        <span>Hoy</span>
        <span>Todos los choferes</span>
        <span className={styles.panelExport}>Exportar a Excel</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Hora</th>
            <th>Cliente</th>
            <th className={styles.wide}>Pago</th>
            <th>Estatus</th>
          </tr>
        </thead>
        <tbody>
          {SAMPLE.map((d) => (
            <tr key={d.invoice}>
              <td>{d.time}</td>
              <td>
                <strong>{d.client}</strong>
                <span>
                  Factura {d.invoice} · {d.driver}
                </span>
              </td>
              <td className={styles.wide}>
                <span className={`${styles.status} ${d.paid ? styles.statusOk : styles.statusWarn}`}>
                  {d.paid ? "Pagado" : "Crédito"}
                </span>
              </td>
              <td>
                <Status ok={d.ok} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The route's stops, in order, from the base (B). */
const STOPS = [
  [204, 44],
  [262, 74],
  [290, 122],
  [232, 150],
  [176, 172],
  [136, 128],
];

function RouteMock() {
  const base = [150, 62];
  const line = [base, ...STOPS].map(([x, y]) => `${x} ${y}`).join(" L");
  return (
    <svg
      className={styles.route}
      viewBox="0 0 360 220"
      role="img"
      aria-label="Mapa con una ruta de seis paradas, en orden desde la base"
    >
      <rect width="360" height="220" fill="#dff1e6" />
      <path d="M0 0h96c18 40-8 70 6 110s-10 70 4 110H0z" fill="#bfe3f2" />
      <g stroke="#fff" strokeWidth="7" strokeLinecap="round">
        <path d="M100 78 360 104M108 150l252 22M196 0l26 220" />
      </g>
      <g fill="#fff" stroke="#9aa5a1" strokeWidth="2">
        <circle cx="318" cy="52" r="5" />
        <circle cx="262" cy="196" r="5" />
        <circle cx="330" cy="190" r="5" />
      </g>
      <path
        d={`M${line}`}
        fill="none"
        stroke="#0e5a4a"
        strokeWidth="3.5"
        strokeDasharray="1 8"
        strokeLinecap="round"
      />
      <rect x={base[0] - 12} y={base[1] - 12} width="24" height="24" rx="6" fill="#10231e" />
      <text x={base[0]} y={base[1] + 4.5} className={styles.routeLabel}>
        B
      </text>
      {STOPS.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="12" fill="#1a7d67" stroke="#fff" strokeWidth="2.5" />
          <text x={x} y={y + 4.5} className={styles.routeLabel}>
            {i + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}
