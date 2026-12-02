// AF: agent with JDK 21 and Docker Compose v2. No automatic merge or deployment.
def runCommand(String command) {
    if (isUnix()) { sh command } else { bat "@echo off\r\n${command}" }
}
def coreMaven(String goals) {
    if (isUnix()) { sh "cd backend && ./mvnw -B ${goals}" }
    else { bat "@echo off\r\ncd backend\r\nmvnw.cmd -B ${goals}" }
}
pipeline {
    agent any
    options { disableConcurrentBuilds(); timeout(time: 45, unit: 'MINUTES') }
    parameters { booleanParam(name: 'DEPLOY_AF', defaultValue: false, description: 'Iniciar o laboratório AF neste agente, com portas AF próprias') }
    stages {
        stage('Core — testes, cobertura e PMD') {
            steps { script { coreMaven('clean verify pmd:check') } }
            post { always {
                junit testResults: 'backend/target/surefire-reports/*.xml', allowEmptyResults: true
                archiveArtifacts artifacts: 'backend/target/site/jacoco/**,backend/target/pmd.xml', allowEmptyArchive: true
            } }
        }
        stage('AI Orchestrator — testes') {
            steps { script {
                if (isUnix()) { sh './backend/mvnw -B -f services/ai-orchestrator/pom.xml verify' }
                else { bat '@echo off\r\nbackend\\mvnw.cmd -B -f services/ai-orchestrator/pom.xml verify' }
            } }
            post { always { junit testResults: 'services/ai-orchestrator/target/surefire-reports/*.xml', allowEmptyResults: true } }
        }
        stage('Compose e builds de todos os serviços') {
            steps { script {
                runCommand('docker compose config --quiet')
                runCommand('docker compose build app frontend ml training-worker ai')
            } }
        }
        stage('ML e worker — testes no container') {
            steps { script {
                runCommand('docker compose run --rm --no-deps -e MODEL_DIR=/tmp/af-tests ml sh -c "pip install --user -q -r requirements-dev.txt && python -m pytest -q -p no:cacheprovider"')
            } }
        }
        stage('Executar laboratório AF') {
            when { expression { params.DEPLOY_AF } }
            steps { script {
                runCommand('docker compose up --build -d --wait --wait-timeout 1200')
                echo 'Aplicação AF: http://localhost:18082 — realizar o roteiro de RAG/agente do README.'
            } }
        }
    }
    post { always { archiveArtifacts artifacts: 'backend/target/*.jar,services/ai-orchestrator/target/*.jar', allowEmptyArchive: true } }
}
