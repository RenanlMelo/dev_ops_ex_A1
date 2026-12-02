// A code view expands one C3 component. Other classes remain contextual contracts.
// sourceFile identifies the authored source used by both the reference and presentation renderers.
export const codeScenes = [
  { id: 'c4-coordenacao', title: 'Coordenação do agente', scope: 'core_agents', sourceFile: 'c4-codigo-1.mmd',
    focus: ['AfAgentService'], include: ['AfAgentService', 'AfLearningService', 'AfStudyPlanService', 'AfLearningConsentService', 'AfGateways'],
    contracts: { AfLearningService: ['delegatedRead'], AfStudyPlanService: ['create'], AfLearningConsentService: ['require'], AfGateways: ['ai'] },
    note: 'AfAgentService coordena as chamadas. Aprendizagem, planos, consentimento e clientes HTTP são componentes colaboradores do Core.' },
  { id: 'c4-planos', title: 'Planos de aprendizagem', scope: 'core_plans', sourceFile: 'c4-codigo-1.mmd',
    focus: ['AfStudyPlanService'], include: ['AfStudyPlanService', 'AfLearningConsentService', 'CourseCatalog', 'AfStore'],
    contracts: { AfLearningConsentService: ['execute'], CourseCatalog: ['list'], AfStore: ['list', 'one', 'jdbc', 'encode'] },
    note: 'AfStudyPlanService solicita autorização, valida o catálogo e persiste o plano. Consentimento, catálogo e persistência ficam fora desta fronteira.' },
  { id: 'c4-consentimento', title: 'Consentimento e auditoria', scope: 'core_consents', sourceFile: 'c4-codigo-1.mmd',
    focus: ['AfLearningConsentService'], include: ['AfLearningConsentService', 'AfLearningService', 'User', 'AfStore'],
    note: 'AfLearningConsentService confere proprietário, validade e escopos e registra a execução. User é o record AfIdentity.User, usado como contexto de identidade.' },
  { id: 'c4-pedidos', title: 'Pedidos e resultados de treinamento', scope: 'core_training', sourceFile: 'c4-codigo-2.mmd',
    focus: ['AfTrainingService'], include: ['AfTrainingService', 'AfController', 'AfMessaging', 'AfStore'],
    note: 'AfTrainingService grava pedido e outbox na mesma transação e aplica resultados monotônicos. A publicação no RabbitMQ pertence a AfMessaging.' },
  { id: 'c4-treinamento', title: 'Publicação da outbox e consumo de resultados', scope: 'core_messaging', sourceFile: 'c4-codigo-2.mmd',
    focus: ['AfMessaging'], include: ['AfMessaging', 'AfTrainingService', 'AfStore', 'RabbitTemplate', 'CorrelationData'],
    note: 'AfMessaging publica com confirmação e encaminha resultados ao serviço de treinamento. RabbitTemplate e CorrelationData são tipos da biblioteca Spring AMQP.' },
  { id: 'c4-rag', title: 'Indexação e recuperação com fontes', scope: 'ai_rag', sourceFile: 'c4-codigo-3.mmd',
    focus: ['RagService', 'InputDocument', 'Request', 'Answer'],
    note: 'Os records exibidos são tipos internos de RagService. VectorStore e ChatClient são contratos Spring AI consumidos pelo componente.' },
  { id: 'c4-orientacao', title: 'Orientação e proposta de plano', scope: 'ai_guide', sourceFile: 'c4-codigo-4.mmd',
    focus: ['GuidanceService', 'Request', 'Plan'],
    note: 'GuidanceService e seus records implementam a orientação. LearnerTools é um tipo Java interno, mas representa o componente Ferramentas separado no C3.' },
  { id: 'c4-ferramentas', title: 'Ferramentas autorizadas do agente', scope: 'ai_tools', sourceFile: 'c4-codigo-4.mmd',
    focus: ['LearnerTools'], include: ['LearnerTools', 'Request', 'RestClient'],
    note: 'LearnerTools limita chamadas, propaga o contexto confiável e invoca o Core. Ser uma classe interna de GuidanceService não altera sua responsabilidade no C3.' },
  { id: 'c4-ml-api', title: 'Entrada e validação da classificação', scope: 'ml_api', sourceFile: 'c4-codigo-5.mmd',
    focus: ['app_py', 'Scores', 'Classification'], include: ['app_py', 'Scores', 'Classification', 'engine_py'],
    contracts: { engine_py: ['initialize', 'classify'] },
    note: 'app.py valida o corpo com Pydantic e encaminha a inferência ao motor. Os blocos Python representam módulos, modelos e funções reais, não classes Java.' },
  { id: 'c4-ml', title: 'Motor compartilhado de machine learning', scope: 'ml_runtime', sourceFile: 'c4-codigo-5.mmd',
    focus: ['engine_py'], include: ['engine_py', 'app_py', 'worker_py', 'DecisionTreeClassifier', 'SQLiteConnection', 'Joblib'],
    contracts: { app_py: ['lifespan', 'classify'], worker_py: ['consume'] },
    note: 'O foco é engine.py, implementação do runtime de ML. app.py e worker.py são clientes em processos distintos; cada processo carrega sua cópia do módulo.' }
]

export const referenceCodeScenes = ['c4-coordenacao', 'c4-treinamento', 'c4-rag', 'c4-orientacao', 'c4-ml'].map(id => codeScenes.find(scene => scene.id === id))

export const codeScopeAnchors = {
  core_agents: 'coordenação-e-consentimento-de-aprendizagem',
  core_plans: 'quem-autoriza-e-salva-o-plano',
  core_consents: 'coordenação-e-consentimento-de-aprendizagem',
  core_training: 'pedidos-outbox-e-resultados-de-treinamento',
  core_messaging: 'pedidos-outbox-e-resultados-de-treinamento',
  ai_rag: 'rag-vetores-e-geração-com-contexto',
  ai_guide: 'agente-e-ferramentas-autorizadas',
  ai_tools: 'agente-e-ferramentas-autorizadas',
  ml_api: 'inferência-e-telemetria-do-classificador',
  ml_runtime: 'inferência-e-telemetria-do-classificador',
  ui_af: 'frontend-e-composição-das-áreas'
}
