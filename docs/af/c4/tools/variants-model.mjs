// Presentation alternatives reuse the identities of the implemented C4 model.
// Positions only change the drawing. They do not create new runtime services.
export const styles = [
  {id:'apresentacao', name:'A · Apresentação', description:'Poucas caixas, leitura horizontal e caminhos separados.', color:'#175B99'},
  {id:'camadas', name:'B · Camadas', description:'Dependências organizadas de cima para baixo.', color:'#374151'},
  {id:'fluxo', name:'C · Um fluxo por vez', description:'Classificação como recorte; os demais fluxos ficam em vistas próprias.', color:'#17614D'}
];

const n=(id,x,y,w=210,h=130)=>({id,x,y,w,h});
const e=(from,to,label,points,labelAt,protocol='')=>({from,to,label,points,labelAt,protocol});
const classes={
  AfStudyPlanService:{name:'AfStudyPlanService',type:'Classe Java',methods:['~create(user, consent, request, args)', '-persist(user, request, args)', '~list(user)'],source:'backend/src/main/java/com/example/devopsac1/af/internal/AfStudyPlanService.java'},
  AfLearningConsentService:{name:'AfLearningConsentService',type:'Classe Java',methods:['~require(user, consent, tool)', '~execute(user, consent, request, tool, action)'],source:'backend/src/main/java/com/example/devopsac1/af/internal/AfLearningConsentService.java'},
  CourseCatalog:{name:'CourseCatalog',type:'Interface Java',methods:['+list(limit)'],source:'backend/src/main/java/com/example/devopsac1/curso/api/CourseCatalog.java'},
  AfStore:{name:'AfStore',type:'Classe Java',methods:['+one(sql, args)', '+jdbc()', '+encode(value)'],source:'backend/src/main/java/com/example/devopsac1/af/internal/AfStore.java'},
  AfLearningService:{name:'AfLearningService',type:'Classe Java',methods:['~assess(user, answers)', '~classify(user, id, persist)'],source:'backend/src/main/java/com/example/devopsac1/af/internal/AfLearningService.java'},
  AfGateways:{name:'AfGateways',type:'Classe Java',methods:['~classify(scores)'],source:'backend/src/main/java/com/example/devopsac1/af/internal/AfGateways.java'}
};
export {classes};

export const compact={
  collaborator:{description:'Desenvolve a própria capacitação.'},
  administrator:{name:'Administrador',description:'Gerencia a mesma plataforma.'},
  forma:{description:'Cursos, avaliações, recomendações e planos em uma plataforma.'},
  spa:{description:'Interface de capacitação.',technology:'Vue 3'},
  web:{name:'Entrada web',description:'Entrega a SPA e encaminha /api.',technology:'Nginx'},
  core:{description:'Executa as regras de negócio.',technology:'Spring Boot'},
  ml:{description:'Classifica competências.',technology:'FastAPI / scikit-learn'},
  ai:{description:'RAG e agente autorizado.',technology:'Spring AI / Java'},
  broker:{name:'RabbitMQ',description:'Transporta pedidos e resultados.',technology:'AMQP'},
  worker:{description:'Executa o treinamento.',technology:'Python / pika'},
  ollama:{name:'Ollama',description:'Geração e embeddings locais.',technology:'Ollama'},
  coredb:{name:'Dados de negócio',description:'Avaliações e demais dados.',technology:'PostgreSQL / af_core'},
  models:{name:'Registry de ML',description:'Versão ativa e artefatos.',technology:'SQLite / joblib'},
  core_api:{name:'API da AF',description:'Recebe a operação HTTP.',technology:'Spring MVC / AfController'},
  core_agents:{name:'Coordenação do agente',description:'Encaminha a ferramenta.',technology:'Java / AfAgentService'},
  core_plans:{name:'Planos de Aprendizagem',description:'Valida e salva o plano.',technology:'Java / AfStudyPlanService'},
  core_consents:{name:'Consentimento',description:'Autoriza o uso do recurso.',technology:'Java / AfLearningConsentService'},
  courses:{name:'Catálogo de cursos',description:'Fornece IDs e nomes oficiais.',technology:'Java / CourseCatalog'},
  core_store:{name:'Persistência da AF',description:'Executa consultas e gravações.',technology:'Spring JDBC / AfStore'},
  core_learning:{name:'Avaliação de competências',description:'Consulta scores e classifica.',technology:'Java / AfLearningService'},
  core_gateways:{name:'Cliente de ML',description:'Encaminha os scores.',technology:'RestClient / AfGateways'}
};

const overviewNote='Recorte das aplicações. Bancos, armazenamento e observabilidade estão nas vistas completas do C2.';
const componentNote='Escopo: Core. Dependências selecionadas do fluxo; autenticação da requisição é pressuposta e permanece no Core.';
const codeNote='Código real de Aprendizagem. Assinaturas abreviadas; o coordenador de IA não persiste planos.';

export const variants=[
  {id:'a-c1',style:'apresentacao',level:'C1',title:'Uma plataforma, dois papéis',subtitle:'Pessoas e objetivos de uso',width:1160,height:750,
    nodes:[n('collaborator',110,140,300,180),n('administrator',750,140,300,180),n('forma',405,480,350,150)],
    edges:[e('collaborator','forma','Avalia e autoriza planos',[[260,320],[260,390],[490,390],[490,480]],[310,365]),e('administrator','forma','Gerencia a capacitação',[[900,320],[900,390],[670,390],[670,480]],[845,365])],
    note:'As figuras são pessoas. Colaborador e Administrador usam a mesma aplicação, com permissões diferentes.'},
  {id:'a-c2',style:'apresentacao',level:'C2',title:'Aplicações e caminhos principais',subtitle:'Entrada web, negócio, IA e treinamento',width:1180,height:850,boundary:[20,115,1140,655,'Sistema FORMA · aplicações e serviços'],
    nodes:[n('spa',40,315),n('web',330,315),n('core',620,315),n('ml',910,150),n('ai',910,450),n('ollama',910,650,210,110),n('broker',620,650,210,110),n('worker',330,650,210,110)],
    edges:[e('spa','web','Acessa',[[250,380],[330,380]],[290,358],'HTTP'),e('web','core','Encaminha',[[540,380],[620,380]],[580,358],'REST'),e('core','ml','Classifica',[[830,355],[870,355],[870,215],[910,215]],[870,298],'REST'),e('core','ai','Consulta',[[830,405],[870,405],[870,515],[910,515]],[870,475],'REST'),e('ai','ollama','Gera',[[1015,580],[1015,650]],[1076,615],'HTTP'),e('core','broker','Publica / consome',[[725,445],[725,650]],[725,550],'AMQP'),e('worker','broker','Consome / publica',[[540,705],[620,705]],[580,678],'AMQP')],note:overviewNote},
  {id:'a-c3',style:'apresentacao',level:'C3',title:'Quem autoriza e salva o plano',subtitle:'Componentes do Core · gravação de planos',width:1210,height:820,boundary:[20,115,1170,625,'Container Core · componentes selecionados'],
    nodes:[n('core_api',40,340,220,140),n('core_agents',340,340,220,140),n('core_plans',640,340,220,140),n('core_consents',640,135,220,140),n('courses',940,340,220,140),n('core_store',640,570,220,140)],
    edges:[e('core_api','core_agents','Encaminha',[[260,410],[340,410]],[300,386]),e('core_agents','core_plans','Solicita gravação',[[560,410],[640,410]],[600,386]),e('core_plans','core_consents','Autoriza',[[750,340],[750,275]],[800,310]),e('core_plans','courses','Valida cursos',[[860,410],[940,410]],[900,386]),e('core_plans','core_store','Persiste',[[750,480],[750,570]],[800,528])],note:componentNote},
  {id:'a-c4',style:'apresentacao',level:'C4',title:'Classes da gravação autorizada',subtitle:'Código de Aprendizagem · relações de chamada',width:1180,height:750,
    nodes:[n('AfStudyPlanService',40,190,300,190),n('AfLearningConsentService',440,190,300,190),n('AfStore',840,190,300,190),n('CourseCatalog',40,520,300,150)],
    edges:[e('AfStudyPlanService','AfLearningConsentService','execute()',[[340,260],[440,260]],[390,236]),e('AfLearningConsentService','AfStore','Consulta / audita',[[740,260],[840,260]],[790,236]),e('AfStudyPlanService','CourseCatalog','list()',[[130,380],[130,520]],[180,470]),e('AfStudyPlanService','AfStore','jdbc().update()',[[250,380],[250,460],[990,460],[990,380]],[620,440])],note:codeNote},

  {id:'b-c1',style:'camadas',level:'C1',title:'Papéis e sistema compartilhado',subtitle:'Objetivos de negócio, sem detalhar telas',width:1160,height:800,
    nodes:[n('collaborator',60,140,300,180),n('administrator',60,460,300,180),n('forma',690,310,370,170)],
    edges:[e('collaborator','forma','Avalia competências e autoriza planos',[[360,230],[510,230],[510,350],[690,350]],[505,205]),e('administrator','forma','Mantém cadastros e acompanha treinamento',[[360,550],[510,550],[510,440],[690,440]],[510,585])],
    note:'Uma única FORMA. Os papéis representam pessoas, não frontends ou microsserviços.'},
  {id:'b-c2',style:'camadas',level:'C2',title:'Aplicações organizadas por dependência',subtitle:'Leitura de cima para baixo',width:1180,height:850,boundary:[20,115,1140,655,'Sistema FORMA · containers'],
    nodes:[n('spa',80,135,220,115),n('web',465,135,220,115),n('core',465,310,220,115),n('ml',80,475,220,115),n('ai',465,475,220,115),n('broker',850,475,220,115),n('ollama',465,650,220,110),n('worker',850,650,220,110)],
    edges:[e('spa','web','Acessa',[[300,192],[465,192]],[383,171],'HTTP'),e('web','core','Encaminha',[[575,250],[575,310]],[650,280],'REST'),e('core','ml','Classifica',[[465,365],[380,365],[380,530],[300,530]],[365,445],'REST'),e('core','ai','Consulta IA',[[575,425],[575,475]],[650,450],'REST'),e('core','broker','Publica / consome',[[685,365],[770,365],[770,530],[850,530]],[803,440],'AMQP'),e('ai','ollama','Gera',[[575,590],[575,650]],[645,623],'HTTP'),e('worker','broker','Consome / publica',[[960,650],[960,590]],[1120,623],'AMQP')],note:overviewNote},
  {id:'b-c3',style:'camadas',level:'C3',title:'Plano sob responsabilidade de Aprendizagem',subtitle:'Componentes do Core · orquestração e dependências',width:1180,height:860,boundary:[20,115,1140,655,'Container Core · componentes selecionados'],
    nodes:[n('core_api',465,135,220,130),n('core_agents',465,310,220,130),n('core_plans',465,485,220,130),n('core_consents',80,660,220,105),n('courses',465,660,220,105),n('core_store',850,660,220,105)],
    edges:[e('core_api','core_agents','Encaminha',[[575,265],[575,310]],[665,290]),e('core_agents','core_plans','Cria plano',[[575,440],[575,485]],[685,465]),e('core_plans','core_consents','Autoriza',[[500,615],[500,635],[190,635],[190,660]],[320,615]),e('core_plans','courses','Catálogo',[[575,615],[575,660]],[645,638]),e('core_plans','core_store','Persiste',[[650,615],[650,635],[960,635],[960,660]],[820,615])],note:componentNote},
  {id:'b-c4',style:'camadas',level:'C4',title:'Uma classe coordena as dependências',subtitle:'Código real · métodos selecionados',width:1180,height:820,
    nodes:[n('AfStudyPlanService',440,145,300,190),n('AfLearningConsentService',40,450,300,190),n('CourseCatalog',440,450,300,190),n('AfStore',840,450,300,190)],
    edges:[e('AfStudyPlanService','AfLearningConsentService','execute()',[[480,335],[480,380],[190,380],[190,450]],[310,360]),e('AfStudyPlanService','CourseCatalog','list()',[[590,335],[590,450]],[635,405]),e('AfStudyPlanService','AfStore','jdbc().update()',[[700,335],[700,380],[990,380],[990,450]],[855,360]),e('AfLearningConsentService','AfStore','Consulta / audita',[[190,640],[190,700],[990,700],[990,640]],[590,678])],note:codeNote},

  {id:'c-c1',style:'fluxo',level:'C1',title:'Duas pessoas, um único sistema',subtitle:'Contexto de negócio da FORMA',width:1180,height:620,
    nodes:[n('collaborator',30,210,280,180),n('forma',420,255,340,170),n('administrator',870,210,280,180)],
    edges:[e('collaborator','forma','Avalia e autoriza',[[310,340],[420,340]],[365,315]),e('administrator','forma','Gerencia',[[870,340],[760,340]],[815,315])],
    note:'Os papéis usam a mesma aplicação. A operação técnica é apresentada na observabilidade do C2.'},
  {id:'c-c2',style:'fluxo',level:'C2',title:'Somente o caminho da classificação',subtitle:'Recorte de containers · classificação com ML',width:1180,height:800,boundary:[20,115,1140,605,'Sistema FORMA · containers usados neste fluxo'],
    nodes:[n('spa',40,250),n('web',330,250),n('core',620,250),n('ml',910,250),n('coredb',620,550,210,130),n('models',910,550,210,130)],
    edges:[e('spa','web','Solicita',[[250,315],[330,315]],[290,290],'HTTP'),e('web','core','Encaminha',[[540,315],[620,315]],[580,290],'REST'),e('core','ml','Envia scores',[[830,315],[910,315]],[870,290],'REST'),e('core','coredb','Consulta avaliação',[[725,380],[725,550]],[725,465],'SQL'),e('ml','models','Lê versão ativa',[[1015,380],[1015,550]],[1015,465],'Arquivos / SQLite')],note:'Recorte de classificação. RAG, treinamento e observabilidade continuam existentes e são documentados separadamente.'},
  {id:'c-c3',style:'fluxo',level:'C3',title:'Classificação dentro do Core',subtitle:'Componentes do Core e dependências externas',width:1220,height:800,boundary:[20,135,870,565,'Container Core · componentes do fluxo'],
    nodes:[n('core_api',40,270,220,140),n('core_learning',340,270,220,140),n('core_gateways',640,270,220,140),n('core_store',340,540,220,130),n('ml',960,270,220,140),n('coredb',960,540,220,130)],
    edges:[e('core_api','core_learning','Classifica',[[260,340],[340,340]],[300,315]),e('core_learning','core_gateways','Envia scores',[[560,340],[640,340]],[600,315]),e('core_gateways','ml','Classifica',[[860,340],[960,340]],[910,305],'HTTP / JSON'),e('core_learning','core_store','Lê avaliação própria',[[450,410],[450,540]],[450,485]),e('core_store','coredb','Consulta',[[560,605],[960,605]],[760,580],'JDBC / SQL')],note:'Somente quatro componentes no Core. A API ML e o banco são dependências fora desse container.'},
  {id:'c-c4',style:'fluxo',level:'C4',title:'Classes do caso de uso de classificação',subtitle:'Código real · colaboração mínima',width:1180,height:780,
    nodes:[n('AfLearningService',440,170,300,190),n('AfGateways',100,520,300,170),n('AfStore',780,520,300,170)],
    edges:[e('AfLearningService','AfGateways','classify(scores)',[[500,360],[500,420],[250,420],[250,520]],[360,399]),e('AfLearningService','AfStore','one() / jdbc()',[[680,360],[680,420],[930,420],[930,520]],[815,399])],note:'Scores são enviados ao ML. A consulta da avaliação filtra id e proprietário antes da chamada externa.'}
];
