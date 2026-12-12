pipeline {
    agent any

    options {
        timeout(time: 15, unit: 'MINUTES')
        disableConcurrentBuilds()
        timestamps()
    }

 
    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('API Tests') {
            steps {
                dir('services/api') {
                    sh 'npm test'
                }
            }
        }

        stage('Worker Tests') {
            steps {
                dir('services/worker') {
                    sh 'npm test'
                }
            }
        }

        stage('Frontend Tests') {
            steps {
                dir('services/frontend') {
                    sh 'npm test'
                }
            }
        }

        stage('Frontend Build') {
            steps {
                dir('services/frontend') {
                    sh 'npm run build'
                }
            }
        }
    }

    post {
        success {
            echo "CI pipeline passed "
        }
        failure {
            echo 'CI pipeline failed. Check the stage logs.'
        }
        always {
            cleanWs()
        }
    }
}
