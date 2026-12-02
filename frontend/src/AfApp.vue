<script setup>
import { computed, ref, onMounted, onUnmounted, watch } from 'vue'
import LegacyApp from './App.vue'
import AfIcon from './AfIcon.vue'
import AfLoading from './AfLoading.vue'
import { afRequest as api } from './api'
import './af.css'

const user = ref(null), username = ref('professora'), password = ref(''), tab = ref('competencias')
const busy = ref(false), error = ref(''), notice = ref('')
const pendingAction = ref(''), pendingTarget = ref(null)
const userMenuOpen = ref(false), sidebarOpen = ref(false), userMenu = ref(null), userButton = ref(null), navigationButton = ref(null)
const questions = ref([]), answers = ref({}), assessments = ref([]), classifications = ref({})
const documents = ref([]), title = ref(''), visibility = ref('PRIVATE'), file = ref(null)
const question = ref('Quais cursos são recomendados pela política de capacitação?'), recommendation = ref(null)
const scopes = ref(['read_assessments', 'list_courses', 'create_plan']), consent = ref(null)
const guidanceQuestion = ref('Consulte minhas avaliações e os cursos disponíveis. Crie e salve um plano de estudos com até três cursos adequados às minhas competências.')
const guidance = ref(null), plans = ref([]), audit = ref([]), jobs = ref([])
const savePlan = ref(false), catalog = ref([]), trainingRefreshError = ref('')
let trainingTimer, refreshingTraining = false
const parse = value => { try { return typeof value === 'string' ? JSON.parse(value) : value } catch { return value } }
const date = value => new Date(Number(value)).toLocaleString('pt-BR')
const names = { read_assessments: 'Consultar minhas avaliações', list_courses: 'Ver os cursos disponíveis', create_plan: 'Salvar meu plano de estudos' }
const skillNames = { java: 'Programação em Java', sql: 'Banco de dados', devops: 'Entrega e operação de sistemas' }
const levelName = level => ({ INICIANTE: 'Iniciante', INTERMEDIARIO: 'Intermediário', AVANCADO: 'Avançado' }[level] || 'Nível não disponível')
const navigation = computed(() => [
  { id: 'competencias', label: 'Minhas habilidades', icon: 'competencies' },
  { id: 'documentos', label: 'Documentos', icon: 'documents' },
  { id: 'recomendacoes', label: 'Recomendações', icon: 'recommendations' },
  { id: 'agente', label: 'Orientação e planos', icon: 'guidance' },
  ...(user.value?.role === 'ADMIN' ? [
    { id: 'treinamento', label: 'Treinar a IA', icon: 'training' },
    { id: 'cursos', label: 'Cursos e conquistas', icon: 'courses' }
  ] : [])
])
const loadingCopy = {
  classify: ['Analisando sua avaliação…', 'Analisando os resultados da sua avaliação.'],
  upload: ['Enviando e preparando documento…', 'Preparando o conteúdo para as próximas consultas. Aguarde a confirmação.'],
  index: ['Preparando documento para consulta…', 'Preparando o conteúdo para as próximas consultas.'],
  recommend: ['Consultando documentos…', 'Buscando informações e preparando sua resposta. Isso pode levar alguns instantes.'],
  guide: ['Gerando orientação…', 'Consultando as informações autorizadas e preparando suas sugestões.'],
  plan: ['Preparando seu plano de estudos…', 'O plano aparecerá na lista após ser salvo. Aguarde a confirmação.'],
  train: ['Solicitando treinamento…', 'Você poderá acompanhar o andamento nesta página.']
}
const currentLoading = computed(() => busy.value ? loadingCopy[pendingAction.value] || ['Aguarde um instante…', 'Estamos concluindo seu pedido.'] : null)
const isPending = (action, target = null) => busy.value && pendingAction.value === action && (target === null || pendingTarget.value === target)
const isTraining = job => ['QUEUED', 'RUNNING'].includes(job.status)
const trainingStatus = status => ({ QUEUED: 'Na fila', RUNNING: 'Treinamento em andamento', SUCCEEDED: 'Concluído', FAILED: 'Não foi possível concluir' }[status] || 'Aguardando atualização')
const planCourses = plan => {
  const content = parse(plan.content)
  return content.courses || (content.courseIds || []).map(id => catalog.value.find(course => course.id === id) || { id, name: 'Curso não disponível no momento' })
}

async function run(action, operation = '', target = null) {
  if (busy.value) return
  busy.value = true; pendingAction.value = operation; pendingTarget.value = target
  error.value = ''; notice.value = ''
  try { await action() } catch (e) {
    error.value = e.message
    if (e.status === 401) { user.value = null; sessionStorage.removeItem('af-token') }
  } finally { busy.value = false; pendingAction.value = ''; pendingTarget.value = null }
}
async function load() {
  const [q, a, d, p, au, c] = await Promise.all(['/af/questionnaires/current', '/af/assessments', '/af/documents', '/af/study-plans', '/af/audit', '/af/courses'].map(path => api(path)))
  questions.value = q; assessments.value = a; documents.value = d; plans.value = p; audit.value = au; catalog.value = c
  if (user.value?.role === 'ADMIN') { jobs.value = await api('/af/training-jobs'); trainingRefreshError.value = '' }
}
async function refreshTraining() {
  if (busy.value || refreshingTraining) return
  const owner = user.value?.id
  refreshingTraining = true
  try {
    const result = await api('/af/training-jobs')
    if (user.value?.id === owner) jobs.value = result
  } catch (e) {
    if (user.value?.id !== owner) return
    trainingRefreshError.value = 'Não foi possível atualizar o treinamento. Clique em Verificar andamento para tentar novamente.'
    if (e.status === 401) { user.value = null; sessionStorage.removeItem('af-token') }
  } finally { refreshingTraining = false }
}
watch(() => [tab.value, user.value?.id, jobs.value.some(isTraining), trainingRefreshError.value], () => {
  clearInterval(trainingTimer)
  if (tab.value === 'treinamento' && user.value?.role === 'ADMIN' && jobs.value.some(isTraining) && !trainingRefreshError.value) trainingTimer = setInterval(refreshTraining, 3000)
})
async function login() {
  await run(async () => {
    const result = await api('/af/login', { method: 'POST', body: JSON.stringify({ username: username.value, password: password.value }) })
    sessionStorage.setItem('af-token', result.token); user.value = result.user; password.value = ''; await load()
  })
}
async function logout() {
  if (busy.value) return
  userMenuOpen.value = false
  await run(async () => { await api('/af/logout', { method: 'POST' }) })
  sessionStorage.removeItem('af-token'); user.value = null; consent.value = null
  recommendation.value = null; guidance.value = null; classifications.value = {}; answers.value = {}; jobs.value = []
  tab.value = 'competencias'; sidebarOpen.value = false
}
function selectTab(id) {
  tab.value = id; sidebarOpen.value = false; userMenuOpen.value = false
  error.value = ''; notice.value = ''
}
function closeOutside(event) { if (!userMenu.value?.contains(event.target)) userMenuOpen.value = false }
function closeOnEscape(event) {
  if (event.key !== 'Escape') return
  if (userMenuOpen.value) { userMenuOpen.value = false; userButton.value?.focus() }
  if (sidebarOpen.value) { sidebarOpen.value = false; navigationButton.value?.focus() }
}
async function submitAssessment() {
  await run(async () => { await api('/af/assessments', { method: 'POST', body: JSON.stringify({ answers: answers.value }) }); await load(); notice.value = 'Avaliação salva. Clique em Ver meu nível para conhecer o resultado da análise.' })
}
async function classify(id) {
  await run(async () => { classifications.value[id] = await api(`/af/assessments/${id}/classification`, { method: 'POST' }); await load() }, 'classify', id)
}
async function upload() {
  await run(async () => {
    if (!file.value) throw new Error('Selecione um arquivo TXT ou PDF.')
    const body = new FormData(); body.append('title', title.value); body.append('visibility', visibility.value); body.append('file', file.value)
    const result = await api('/af/documents', { method: 'POST', body }); await load()
    notice.value = result.status === 'INDEXED' ? 'Documento pronto para ser consultado nas recomendações.' : 'Documento salvo, mas ainda não está pronto para consulta. Clique em Preparar para consulta para tentar novamente.'
  }, 'upload')
}
async function index(id) { await run(async () => { await api(`/af/documents/${id}/index`, { method: 'POST' }); await load() }, 'index', id) }
async function recommend() {
  await run(async () => { recommendation.value = null; recommendation.value = await api('/af/recommendations', { method: 'POST', body: JSON.stringify({ question: question.value }) }) }, 'recommend')
}
async function grant() { await run(async () => { consent.value = await api('/af/agent-consents', { method: 'POST', body: JSON.stringify({ scopes: scopes.value }) }) }) }
async function revoke() { await run(async () => { await api(`/af/agent-consents/${consent.value.id}`, { method: 'DELETE' }); consent.value = null; notice.value = 'Autorização encerrada. O assistente não pode mais usar essas ações.' }) }
async function guide() {
  if (!consent.value) return
  await run(async () => {
    guidance.value = null
    try { guidance.value = await api('/af/guidance', { method: 'POST', body: JSON.stringify({ consentId: consent.value.id, question: guidanceQuestion.value, savePlan: savePlan.value }) }) }
    finally { await load() }
  }, savePlan.value ? 'plan' : 'guide')
}
async function train() { await run(async () => { await api('/af/training-jobs', { method: 'POST' }); await load(); notice.value = 'Treinamento solicitado. O andamento será atualizado automaticamente enquanto esta página estiver aberta.' }, 'train') }
onMounted(async () => {
  document.addEventListener('pointerdown', closeOutside); document.addEventListener('keydown', closeOnEscape)
  if (sessionStorage.getItem('af-token')) await run(async () => { user.value = await api('/af/me'); await load() })
})
onUnmounted(() => {
  clearInterval(trainingTimer)
  document.removeEventListener('pointerdown', closeOutside); document.removeEventListener('keydown', closeOnEscape)
})
</script>

<template>
  <div class="af-shell">
    <header class="af-header">
      <div class="af-header-brand">
        <button v-if="user" ref="navigationButton" class="af-nav-toggle" type="button" :aria-label="sidebarOpen ? 'Fechar navegação' : 'Abrir navegação'" :aria-expanded="sidebarOpen" aria-controls="af-navigation" @click="sidebarOpen = !sidebarOpen; userMenuOpen = false"><AfIcon :name="sidebarOpen ? 'close' : 'menu'" /></button>
        <div class="af-brand"><strong>FORMA</strong><span>Capacitação e desenvolvimento</span></div>
      </div>
      <div v-if="user" ref="userMenu" class="af-account">
        <button ref="userButton" class="af-account-button" type="button" aria-label="Menu da conta" :aria-expanded="userMenuOpen" aria-controls="af-account-menu" @click="userMenuOpen = !userMenuOpen; sidebarOpen = false"><AfIcon name="user" /><AfIcon name="chevron" /></button>
        <div v-if="userMenuOpen" id="af-account-menu" class="af-account-menu" aria-label="Sua conta">
          <p class="af-account-label">SUA CONTA</p><strong>{{ user.name }}</strong><span class="af-account-role">{{ user.role === 'ADMIN' ? 'Administrador' : 'Colaborador' }}</span>
          <button type="button" @click="logout" :disabled="busy"><AfIcon name="logout" />Sair da conta</button>
        </div>
      </div>
    </header>
    <main v-if="!user" class="af-login">
      <p class="af-eyebrow">DESENVOLVA SEU PRÓXIMO PASSO</p><h1>Aprender com direção.</h1><p>Conheça suas habilidades, receba sugestões baseadas em documentos e monte seu plano de estudos.</p>
      <form @submit.prevent="login"><label>Usuário<input v-model="username" autocomplete="username" required maxlength="80"></label><label>Senha<input v-model="password" type="password" autocomplete="current-password" required maxlength="200"></label><button class="af-primary" :disabled="busy">{{ busy ? 'Entrando…' : 'Entrar' }}</button></form>
      <p class="af-hint">Ambiente acadêmico: professora ou colaborador · senha inicial <code>Af2026!</code></p>
      <p v-if="error" role="alert" class="af-error">{{ error }}</p>
    </main>
    <div v-else class="af-workspace">
      <button v-if="sidebarOpen" class="af-sidebar-backdrop" type="button" aria-label="Fechar navegação" @click="sidebarOpen = false"></button>
      <aside id="af-navigation" class="af-sidebar" :class="{ 'is-open': sidebarOpen }">
        <p class="af-sidebar-caption">ESPAÇO DE APRENDIZAGEM</p>
        <nav class="af-nav" aria-label="Seções da plataforma"><button v-for="item in navigation" :key="item.id" type="button" :class="{ active: tab === item.id }" :aria-current="tab === item.id ? 'page' : undefined" @click="selectTab(item.id)"><AfIcon :name="item.icon" /><span>{{ item.label }}</span></button></nav>
        <div class="af-sidebar-footer"><AfIcon name="courses" /><p>Seu próximo passo<br><strong>começa aprendendo.</strong></p></div>
      </aside>
      <div class="af-main-pane">
        <div class="af-messages"><AfLoading v-if="currentLoading" :title="currentLoading[0]" :detail="currentLoading[1]" /><p v-if="error" role="alert" class="af-error">{{ error }}</p><p v-if="notice" role="status" class="af-notice">{{ notice }}</p></div>
        <main v-if="tab !== 'cursos'" class="af-content">
          <section v-if="tab === 'competencias'" class="af-grid">
            <article class="af-card"><p class="af-eyebrow">MEU DESENVOLVIMENTO</p><h1>Avaliação de habilidades</h1><p>Responda às seis perguntas e veja sua pontuação em cada área. Depois, clique em Ver meu nível para receber uma análise com inteligência artificial. Esta é uma demonstração preparada com exemplos fictícios.</p>
              <form @submit.prevent="submitAssessment"><fieldset v-for="q in questions" :key="q.id"><legend>{{ q.text }}</legend><label v-for="(option, i) in q.options" :key="i" class="af-option"><input type="radio" :name="q.id" :value="i" v-model="answers[q.id]" required> {{ option }}</label></fieldset><button class="af-primary" :disabled="busy">Salvar avaliação</button></form>
            </article>
            <aside class="af-card"><h2>Meu histórico</h2><p v-if="!assessments.length">Suas avaliações aparecerão aqui.</p><article v-for="a in assessments" :key="a.id" class="af-result"><time>{{ date(a.created_at) }}</time><dl><template v-for="(score, key) in parse(a.scores)" :key="key"><dt>{{ skillNames[key.toLowerCase()] || key }}</dt><dd>{{ score }} / 100</dd></template></dl><button class="af-ai-button" @click="classify(a.id)" :disabled="busy"><span v-if="isPending('classify', a.id)" class="af-spinner" aria-hidden="true"></span>{{ isPending('classify', a.id) ? 'Analisando…' : 'Ver meu nível' }}</button><div v-if="classifications[a.id] || a.classification" class="af-model"><strong>{{ levelName((classifications[a.id] || parse(a.classification)).level) }}</strong></div></article></aside>
          </section>
          <section v-if="tab === 'documentos'" class="af-grid">
            <article class="af-card"><p class="af-eyebrow">DOCUMENTOS PARA SUAS CONSULTAS</p><h1>Documentos da organização</h1><p>Envie políticas ou orientações em arquivo de texto (TXT) ou PDF com texto selecionável. Limite de 10 MB e 200 mil caracteres. Ao salvar um TXT, escolha a opção UTF-8.</p><form :aria-busy="isPending('upload')" @submit.prevent="upload"><label>Título<input v-model="title" required maxlength="160" :disabled="busy"></label><label>Quem pode consultar?<select v-model="visibility" :disabled="busy"><option value="PRIVATE">Somente eu</option><option v-if="user.role === 'ADMIN'" value="PUBLIC">Todos os colaboradores</option></select></label><label>Arquivo<input type="file" accept=".txt,.pdf" @change="file=$event.target.files[0]" required :disabled="busy"></label><button class="af-primary af-ai-button" :disabled="busy"><span v-if="isPending('upload')" class="af-spinner" aria-hidden="true"></span>{{ isPending('upload') ? 'Enviando e preparando…' : 'Enviar documento' }}</button></form></article>
            <article class="af-card"><h2>Documentos disponíveis</h2><p v-if="!documents.length">Envie um documento para começar.</p><article v-for="d in documents" :key="d.id" class="af-result"><h3>{{ d.title }}</h3><p>{{ d.visibility === 'PUBLIC' ? 'Disponível para todos' : 'Somente você' }} · {{ d.status === 'INDEXED' ? 'Pronto para consulta' : 'Aguardando preparação' }}</p><button v-if="d.status !== 'INDEXED'" class="af-ai-button" @click="index(d.id)" :disabled="busy"><span v-if="isPending('index', d.id)" class="af-spinner" aria-hidden="true"></span>{{ isPending('index', d.id) ? 'Preparando…' : 'Preparar para consulta' }}</button></article></article>
          </section>
          <section v-if="tab === 'recomendacoes'" class="af-card"><p class="af-eyebrow">SUGESTÕES BASEADAS EM DOCUMENTOS</p><h1>Sugestões para seus estudos</h1><p>As respostas usam apenas os documentos compartilhados pela organização e os seus documentos pessoais que já estão prontos para consulta.</p><form :aria-busy="isPending('recommend')" @submit.prevent="recommend"><label>Sua pergunta<textarea v-model="question" required maxlength="2000" rows="3" :disabled="busy"></textarea></label><button class="af-primary af-ai-button" :disabled="busy"><span v-if="isPending('recommend')" class="af-spinner" aria-hidden="true"></span>{{ isPending('recommend') ? 'Consultando documentos…' : 'Consultar documentos' }}</button></form><div v-if="recommendation" class="af-response"><p>{{ recommendation.answer }}</p><ul v-if="recommendation.courses?.length"><li v-for="course in recommendation.courses" :key="course.id">{{ course.name }}</li></ul><h2 v-if="recommendation.sources.length">Documentos usados na resposta</h2><details v-for="(source, i) in recommendation.sources" :key="i"><summary>{{ source.title }} · trecho {{ Number(source.chunk)+1 }}</summary><blockquote>{{ source.excerpt }}</blockquote></details></div></section>
          <section v-if="tab === 'agente'" class="af-grid">
            <article class="af-card"><p class="af-eyebrow">SEU PRÓXIMO PASSO</p><h1>Orientação com sua autorização</h1><p>Escolha o que o assistente pode fazer por você. Essa autorização vale por 30 minutos, e você pode encerrá-la a qualquer momento.</p><fieldset :disabled="!!consent || busy"><legend>O que o assistente pode fazer?</legend><label v-for="(label, key) in names" :key="key" class="af-option"><input type="checkbox" :value="key" v-model="scopes">{{ label }}</label></fieldset><button v-if="!consent" @click="grant" :disabled="busy || !scopes.length">Permitir as ações escolhidas</button><div v-else><p>Autorização ativa até {{ date(consent.expiresAt) }}</p><button @click="revoke" :disabled="busy">Encerrar autorização</button></div><form :aria-busy="isPending('guide') || isPending('plan')" @submit.prevent="guide"><label>Como podemos ajudar?<textarea v-model="guidanceQuestion" rows="4" required maxlength="2000" :disabled="busy"></textarea></label><label class="af-option"><input type="checkbox" v-model="savePlan" :disabled="busy">Criar e salvar um plano com os cursos sugeridos</label><button class="af-primary af-ai-button" :disabled="busy || !consent"><span v-if="isPending('guide') || isPending('plan')" class="af-spinner" aria-hidden="true"></span>{{ isPending('plan') ? 'Preparando e salvando plano…' : isPending('guide') ? 'Gerando orientação…' : 'Pedir orientação' }}</button></form><div v-if="guidance" class="af-response"><p>{{ guidance.answer }}</p><small>Ações realizadas pelo assistente: {{ guidance.toolCalls }}</small></div></article>
            <aside class="af-card"><h2>Meus planos salvos</h2><p v-if="!plans.length">Nenhum plano salvo ainda.</p><article v-for="p in plans" :key="p.id" class="af-result"><time>{{ date(p.created_at) }}</time><p><strong>Cursos disponíveis para estudar</strong></p><ul><li v-for="course in planCourses(p)" :key="course.id">{{ course.name }}</li></ul><details><summary>Por que esses cursos foram sugeridos?</summary><p>{{ parse(p.content).description }}</p><small>A explicação da inteligência artificial pode conter erros. Confira os cursos disponíveis na lista acima.</small></details></article><h2>Histórico do assistente</h2><p v-if="!audit.length">As consultas e os pedidos para salvar planos aparecerão aqui.</p><ul class="af-audit"><li v-for="(a,i) in audit" :key="i">{{ names[a.tool] || 'Outra ação do assistente' }} · {{ a.outcome === 'ALLOWED' ? 'Autorizado' : 'Não autorizado' }}<small>{{ date(a.created_at) }}</small></li></ul></aside>
          </section>
          <section v-if="tab === 'treinamento'" class="af-card"><p class="af-eyebrow">PREPARAÇÃO DA INTELIGÊNCIA ARTIFICIAL</p><h1>Treinar a inteligência artificial</h1><p>Prepare a inteligência artificial para analisar as avaliações. O treinamento usa exemplos fictícios, criados para esta demonstração. Acompanhe o andamento abaixo, sem precisar ficar atualizando a página.</p><div class="af-actions"><button class="af-primary af-ai-button" @click="train" :disabled="busy"><span v-if="isPending('train')" class="af-spinner" aria-hidden="true"></span>{{ isPending('train') ? 'Solicitando treinamento…' : 'Iniciar treinamento' }}</button><button @click="run(load)" :disabled="busy">Verificar andamento</button></div><p v-if="trainingRefreshError" role="alert" class="af-error">{{ trainingRefreshError }}</p><p v-if="!jobs.length">Nenhuma solicitação registrada.</p><article v-for="j in jobs" :key="j.id" class="af-result"><h3>{{ trainingStatus(j.status) }}</h3><time>{{ date(j.created_at) }}</time><AfLoading v-if="isTraining(j)" :title="j.status === 'QUEUED' ? 'Aguardando início do treinamento…' : 'Treinamento em andamento…'" detail="Você pode continuar usando a plataforma enquanto o treinamento acontece." /><div v-if="j.result"><p v-if="parse(j.result).accuracy != null">Acertos nos testes com exemplos fictícios: <strong>{{ (parse(j.result).accuracy*100).toFixed(1) }}%</strong></p><details v-if="parse(j.result).macroF1 != null"><summary>Mais detalhes sobre o resultado</summary><p>Indicador complementar de qualidade (F1): {{ parse(j.result).macroF1.toFixed(3) }}. Valores mais próximos de 1 são melhores.</p><p>Esses resultados vêm de exemplos fictícios, usados apenas para demonstração.</p></details><p v-if="parse(j.result).error">O treinamento não pôde ser concluído. Tente iniciar o treinamento novamente.</p></div></article></section>
        </main>
        <section v-else class="af-legacy" aria-label="Cursos e conquistas"><div class="af-legacy-heading"><p class="af-eyebrow">APRENDA. CONQUISTE. EVOLUA.</p><h1>Cursos e conquistas</h1></div><LegacyApp :embedded="true" /></section>
      </div>
    </div>
  </div>
</template>
