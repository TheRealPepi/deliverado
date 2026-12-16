/**
 * What the public pages say that changes with the business: who to write to,
 * the plans and their prices, the launch offer, the questions and who operates
 * the service. The home page (`LandingPage`) and the terms (`TermsPage`) read
 * it from here, so a price is changed in one place. The source is the sales
 * presentation (`Deliverado_Presentacion_Ventas.pdf`): keep the two saying the
 * same.
 */

/** Where every "sign up" button writes: country code and number, digits only. */
export const WHATSAPP_NUMBER = "529871381435";
/** The same number as people read it. */
export const WHATSAPP_DISPLAY = "987 138 1435";

/** A link that opens a WhatsApp chat with us, with `message` already written. */
export function whatsappLink(message: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export const MESSAGES = {
  trial: "Hola, quiero probar Deliverado con mi equipo.",
  founder: "Hola, quiero apartar un lugar de fundador en Deliverado.",
  leftBehind: "Hola, la app anterior de Deliverado dice que tengo registros sin subir.",
  account: "Hola, quiero una cuenta de Deliverado para mi empresa.",
  terms: "Hola, tengo una duda sobre los términos de Deliverado.",
  plan: (name: string) => `Hola, me interesa el plan ${name} de Deliverado.`,
};

/** Pesos as the page shows them: $1,490. */
export function pesos(amount: number): string {
  return `$${amount.toLocaleString("en-US")}`;
}

export type PlanFeature = {
  text: string;
  /** Shown first, in bold: "Rutas inteligentes:". */
  lead?: string;
  /** False for what the plan leaves out, shown crossed out. */
  included: boolean;
  /** Marked with an asterisk: not released yet (see `UPCOMING_NOTE`). */
  upcoming?: boolean;
};

export type Plan = {
  id: "basico" | "pro" | "empresarial";
  name: string;
  tagline: string;
  /** Pesos a month, tax included. */
  monthly: number;
  includedDrivers: number;
  /** Pesos a month for each driver beyond the included ones. */
  extraDriver: number;
  /** Months not charged when paying a year at once. */
  freeMonths: number;
  /** The one the page recommends. */
  featured?: boolean;
  features: PlanFeature[];
};

export const PLANS: Plan[] = [
  {
    id: "basico",
    name: "Básico",
    tagline: "Entrega comprobada",
    monthly: 390,
    includedDrivers: 1,
    extraDriver: 149,
    freeMonths: 1,
    features: [
      { text: "Fotos de mercancía, de quien recibe o su gafete, y de la factura", included: true },
      { text: "Firma en pantalla", included: true },
      { text: "Ubicación, fecha y hora automáticas", included: true },
      { text: "Panel con todas las entregas y reportes", included: true },
      { text: "Cobranza y recordatorios de pago", included: false },
      { text: "Confirmación al cliente por WhatsApp", included: false },
      { text: "Rutas inteligentes", included: false },
      { text: "Visitas de vendedores", included: false },
      { text: "Inteligencia artificial", included: false },
    ],
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "Entrega + Cobranza",
    monthly: 490,
    includedDrivers: 1,
    extraDriver: 149,
    freeMonths: 2,
    featured: true,
    features: [
      { lead: "Todo lo del plan Básico", text: "", included: true },
      {
        lead: "Rutas inteligentes:",
        text: "la app ordena las paradas del día",
        included: true,
      },
      {
        text: "Cobranza: contado o crédito y recordatorios de pago",
        included: true,
        upcoming: true,
      },
      {
        text: "Confirmación al cliente por WhatsApp y correo",
        included: true,
        upcoming: true,
      },
      { text: "Visitas de vendedores con evidencia", included: true, upcoming: true },
      { text: "Seguimiento de entregas no exitosas", included: true, upcoming: true },
      { text: "Inteligencia artificial", included: false },
    ],
  },
  {
    id: "empresarial",
    name: "Empresarial",
    tagline: "Control total",
    monthly: 1490,
    includedDrivers: 5,
    extraDriver: 129,
    freeMonths: 3,
    features: [
      { lead: "Todo lo del plan Pro", text: "", included: true },
      { text: "IA que verifica el número de cada factura", included: true, upcoming: true },
      { text: "Ranking de choferes por monto entregado", included: true, upcoming: true },
      { text: "Soporte prioritario", included: true },
      { text: "Capacitación continua a tu equipo", included: true },
    ],
  },
];

/** What a year costs paid at once: the months that are charged. */
export function annualPrice(plan: Plan): number {
  return plan.monthly * (12 - plan.freeMonths);
}

export const PRICING_NOTE =
  "Precios mensuales en pesos mexicanos, IVA incluido. Pago anual: Básico 1 mes gratis (pagas 11), Pro 2 meses gratis (pagas 10), Empresarial 3 meses gratis (pagas 9).";

export const UPCOMING_NOTE =
  "Funciones en lanzamiento durante 2027. Pregunta por la fecha de cada una; los clientes fundadores las reciben sin costo adicional en cuanto estén listas.";

/**
 * The launch offer. It runs out (ten places): set `enabled` to false and the
 * home page drops its section, its buttons and its question, and the terms
 * their clause.
 */
export const FOUNDER_OFFER = {
  enabled: true,
  trialDays: 60,
  places: 10,
  receives: [
    { what: "60 días de uso con todas las funciones", value: "Gratis" },
    { what: "Instalación y carga de tus clientes", value: "Valor $3,000" },
    { what: "Capacitación de choferes en persona", value: "Valor $1,500" },
    { what: "Precio congelado de por vida", value: "Nunca sube" },
  ],
  asks: [
    { lead: "15 minutos a la semana", text: "para decirnos qué te sirve y qué falta." },
    {
      lead: "Tu opinión honesta",
      text: "y permiso para usar tu testimonio si quedas contento.",
    },
    {
      lead: "Una decisión al día 60:",
      text: "continúas con tu precio de fundador o lo dejas, sin compromiso.",
    },
  ],
  guarantee:
    "Si en tus primeros 60 días de pago Deliverado no te resolvió al menos un reclamo ni te ayudó a cobrar más rápido, te devolvemos tu dinero.",
  steps: [
    "Hoy elegimos tu plan y el día de instalación.",
    "Cargamos tus clientes y capacitamos a tu equipo.",
    "Desde el primer día, cada entrega queda comprobada.",
  ],
};

export type Question = {
  question: string;
  answer: string;
  /** Only makes sense while the launch offer runs. */
  offerOnly?: boolean;
};

export const FAQ: Question[] = [
  {
    question: "¿Hay que instalar algo?",
    answer:
      "No hay que bajar nada de una tienda de apps. Deliverado se abre en el navegador del teléfono y de la computadora. En el teléfono se agrega a la pantalla de inicio y desde ahí se abre como cualquier otra app.",
  },
  {
    question: "¿Qué teléfono necesitan los choferes?",
    answer:
      "Cualquier Android o iPhone con cámara e internet móvil. La oficina usa la computadora que ya tiene, sin instalar programas.",
  },
  {
    question: "¿Funciona sin señal?",
    answer:
      "Sí. El chofer registra la entrega con sus fotos, la firma y la ubicación aunque no haya internet. Se guarda en el teléfono y se sube sola cuando vuelve la señal, con la fecha y la hora del momento en que se entregó.",
  },
  {
    question: "¿Quién cuenta como usuario de pago?",
    answer:
      "Los choferes y vendedores que usan la app. El administrador no cuenta y es gratis.",
  },
  {
    question: "¿Qué pasa al terminar los 60 días gratis?",
    answer:
      "Tú decides: continúas con tu precio de fundador o lo dejas, sin compromiso. El precio lo acordamos desde el primer día, así que no hay sorpresas.",
    offerOnly: true,
  },
  {
    question: "¿Cómo entra mi equipo?",
    answer:
      "Con su cuenta de Google. El administrador agrega el correo de cada persona y le da su rol: oficina, chofer o vendedor. No hay contraseñas nuevas que recordar, y quitar a alguien le cierra el acceso al momento.",
  },
  {
    question: "¿Puedo llevarme mis datos si dejo de usar Deliverado?",
    answer:
      "Sí. El dueño o un administrador descarga cuando quiera todos los datos y las fotos de la empresa en un solo archivo. Al terminar el servicio te entregamos esa exportación y después borramos tus datos de la plataforma.",
  },
  {
    question: "¿Cuánto tardamos en empezar?",
    answer:
      "Nosotros cargamos a tus clientes y capacitamos a tu equipo. La app se aprende en 5 minutos: registrar una entrega es un recorrido paso a paso.",
  },
];

/**
 * Who operates the service, for the terms page. Empty until the business gives
 * them: the page then says only the product's name and leaves the line out.
 */
export const LEGAL = {
  /** Razón social or the person's full name. */
  name: "",
  /** Domicilio, as it should read in the terms. */
  address: "",
  /** Where notices about the terms are sent. */
  email: "",
};
