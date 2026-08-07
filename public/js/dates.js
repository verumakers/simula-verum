// Datas no formato pedido no brief: "no dia 06/08/2025 às 14:32".

const dataFmt = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const horaFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

export function formatData(iso) {
  return dataFmt.format(new Date(iso));
}

export function formatHora(iso) {
  return horaFmt.format(new Date(iso));
}

/** "06/08/2025 às 14:32" */
export function formatDataHora(iso) {
  return `${formatData(iso)} às ${formatHora(iso)}`;
}

/** Linha do histórico: "Criado no dia 06/08/2025 às 14:32" */
export function formatLog(entry) {
  return `${entry.text} no dia ${formatDataHora(entry.at)}`;
}

/** "agora mesmo", "há 5 min", "ontem", ... */
export function tempoRelativo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return 'agora mesmo';
  if (min < 60) return `há ${min} min`;
  const horas = Math.round(min / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.round(horas / 24);
  if (dias === 1) return 'ontem';
  if (dias < 7) return `há ${dias} dias`;
  return formatData(iso);
}
