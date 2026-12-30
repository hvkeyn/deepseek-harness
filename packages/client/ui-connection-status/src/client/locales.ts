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

/** Japanese dictionary. */
export const ja = {
  'label.online': 'オンライン',
  'label.slow': '接続が遅い',
  'label.offline': 'オフライン',
  'label.checking': '確認中',
  'tip.online': 'インターネットに接続できます。接続が切れると offline-mode スキルが引き継ぎます。',
  'tip.slow': 'インターネット接続が遅いです。まず機械的な作業を進め、大きなコンテキストを一度に読み込むのを避けてください。',
  'tip.offline': 'インターネットに接続できません。offline-mode スキルを使い、ローカルのファイルとツールのみに頼ってください。',
  'tip.checking': 'インターネット接続を確認しています。',
} satisfies Record<ConnectionStatusKey, string>

/** Spanish dictionary. */
export const es = {
  'label.online': 'En línea',
  'label.slow': 'Conexión lenta',
  'label.offline': 'Sin conexión',
  'label.checking': 'Comprobando',
  'tip.online': 'Hay acceso a Internet. Si la conexión se pierde, la skill offline-mode toma el relevo.',
  'tip.slow': 'El acceso a Internet es lento: haz primero los pasos mecánicos y evita cargar mucho contexto a la vez.',
  'tip.offline': 'Sin acceso a Internet: usa la skill offline-mode y apóyate en archivos y herramientas locales.',
  'tip.checking': 'Comprobando el acceso a Internet.',
} satisfies Record<ConnectionStatusKey, string>

/** French dictionary. */
export const fr = {
  'label.online': 'En ligne',
  'label.slow': 'Connexion lente',
  'label.offline': 'Hors ligne',
  'label.checking': 'Vérification',
  'tip.online': 'L’accès à Internet fonctionne. Si la connexion tombe, la skill offline-mode prend le relais.',
  'tip.slow': 'L’accès à Internet est lent : faites d’abord les étapes mécaniques et évitez de charger beaucoup de contexte d’un coup.',
  'tip.offline': 'Pas d’accès à Internet : utilisez la skill offline-mode et appuyez-vous sur les fichiers et outils locaux.',
  'tip.checking': 'Vérification de l’accès à Internet.',
} satisfies Record<ConnectionStatusKey, string>

/** German dictionary. */
export const de = {
  'label.online': 'Online',
  'label.slow': 'Langsame Verbindung',
  'label.offline': 'Offline',
  'label.checking': 'Prüfung',
  'tip.online': 'Internet ist erreichbar. Bei Verbindungsabbruch übernimmt der offline-mode-Skill.',
  'tip.slow': 'Internet ist langsam: zuerst mechanische Schritte erledigen und nicht zu viel Kontext auf einmal laden.',
  'tip.offline': 'Kein Internetzugang: Nutze den offline-mode-Skill und verlasse dich auf lokale Dateien und Werkzeuge.',
  'tip.checking': 'Internetzugang wird geprüft.',
} satisfies Record<ConnectionStatusKey, string>

/** Portuguese dictionary. */
export const pt = {
  'label.online': 'Online',
  'label.slow': 'Conexão lenta',
  'label.offline': 'Offline',
  'label.checking': 'Verificando',
  'tip.online': 'Há acesso à Internet. Quando a conexão cair, o skill offline-mode assume.',
  'tip.slow': 'O acesso à Internet está lento: faça primeiro os passos mecânicos e evite carregar muito contexto de uma vez.',
  'tip.offline': 'Sem acesso à Internet: use o skill offline-mode e conte com arquivos e ferramentas locais.',
  'tip.checking': 'Verificando o acesso à Internet.',
} satisfies Record<ConnectionStatusKey, string>
