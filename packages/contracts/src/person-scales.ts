export const personScaleDescriptors = {
  mobility: {
    1: "Se desplaza por sí misma, también si usa bastón o andador.",
    2: "Suele desplazarse sola y necesita ayuda puntual en situaciones concretas.",
    3: "Necesita apoyo en determinados desplazamientos habituales.",
    4: "Necesita acompañamiento en la mayoría de los desplazamientos, aunque hace algunos sin apoyo.",
    5: "Necesita ayuda personal en casi todos sus desplazamientos o cambios de posición."
  },
  vision: {
    1: "Se orienta y reconoce lo que necesita por sí misma, también con gafas.",
    2: "Necesita ayuda puntual con detalles pequeños o poca luz.",
    3: "Necesita ayuda frecuente para algunas actividades, por ejemplo leer etiquetas.",
    4: "Necesita que otra persona le ayude a localizar objetos u orientarse en muchas situaciones cotidianas.",
    5: "Depende del apoyo de otra persona en casi todas las actividades cotidianas que requieren visión."
  },
  hearing: {
    1: "Sigue conversaciones por sí misma, también con audífono.",
    2: "Necesita alguna repetición, por ejemplo cuando hay ruido.",
    3: "En algunas conversaciones habituales necesita que le hablen de frente, repitan o escriban.",
    4: "Necesita apoyo de otra persona para seguir buena parte de las conversaciones cotidianas.",
    5: "Necesita apoyo personal en casi todas las situaciones en las que se transmite información oral."
  }
} as const;

export type PersonScaleDimension = keyof typeof personScaleDescriptors;
export type PersonScaleLevel = 1 | 2 | 3 | 4 | 5 | "unknown" | "not_applicable" | null;

export function personScaleMeaning(dimension: PersonScaleDimension, level: PersonScaleLevel): string {
  if (level === "unknown") return "No lo sé / no evaluado";
  if (level === "not_applicable") return "No aplica";
  if (level === null) return "";
  return personScaleDescriptors[dimension][level];
}
