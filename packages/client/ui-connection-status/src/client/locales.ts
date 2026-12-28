/** `connectionStatus` namespace dictionaries for the session header chip. */

/** Simplified Chinese dictionary (the key-set source of truth). */
export const zh = {
  'label.online': '在线',
  'label.slow': '网络较慢',
  'label.offline': '离线',
  'label.checking': '检查中',
  'tip.online': '可以访问外网。离线技能会在网络断开时接管。',
  'tip.slow': '外网访问较慢：先做机械步骤，避免一次拉取大量上下文。',
  'tip.offline': '无法访问外网：使用 offline-mode 技能，仅依赖本地文件与工具。',
  'tip.checking': '正在检查外网连接。',
} satisfies Record<string, string>

/** The namespace key union. */
export type ConnectionStatusKey = keyof typeof zh

/** English dictionary, checked complete against the zh key set. */
export const en = {
  'label.online': 'Online',
  'label.slow': 'Slow link',
  'label.offline': 'Offline',
  'label.checking': 'Checking',
  'tip.online': 'Internet access works. The offline skill takes over when the connection drops.',
  'tip.slow': 'Internet access is slow: do mechanical steps first and avoid pulling large context at once.',
  'tip.offline': 'No internet access: use the offline-mode skill and rely on local files and tools.',
  'tip.checking': 'Checking internet access.',
} satisfies Record<ConnectionStatusKey, string>

/** Russian dictionary, checked complete against the zh key set. */
export const ru = {
  'label.online': 'Онлайн',
  'label.slow': 'Медленная сеть',
  'label.offline': 'Офлайн',
  'label.checking': 'Проверка',
  'tip.online': 'Интернет доступен. Если связь пропадёт, работу подхватит скилл offline-mode.',
  'tip.slow': 'Интернет медленный: сначала механические шаги, без больших выгрузок контекста.',
  'tip.offline': 'Нет доступа к интернету: используйте скилл offline-mode и полагайтесь на локальные файлы и инструменты.',
  'tip.checking': 'Проверяю доступ к интернету.',
} satisfies Record<ConnectionStatusKey, string>
