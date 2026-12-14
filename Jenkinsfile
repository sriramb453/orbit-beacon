
pipeline {
    agent any

    options {
        timeout(time: 30, unit: 'MINUTES')
        disableConcurrentBuilds()
        timestamps()
    }

    environment {
        REGISTRY = 'ghcr.io'
        IMAGE_OWNER = 'sriramb453'
        EC2_HOST = '172.17.0.1'
        EC2_USER = 'ubuntu'
        DEPLOY_DIR = '/home/ubuntu/orbit-beacon'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Set Image Tag') {
            steps {
                script {
                    env.IMAGE_TAG = sh(
                        script: 'git rev-parse HEAD',
                        returnStdout: true
                    ).trim()

                    echo "Building images for commit: ${env.IMAGE_TAG}"
                }
            }
        }

        stage('API Tests') {
            steps {
                dir('services/api') {
                    sh 'npm ci'
                    sh 'npm test'
                }
            }
        }

        stage('Worker Tests') {
            steps {
                dir('services/worker') {
                    sh 'npm ci'
                    sh 'npm test'
                }
            }
        }

        stage('Frontend Tests') {
            steps {
                dir('services/frontend') {
                    sh 'npm ci'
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

        stage('Docker Build') {
            steps {
                sh '''
	            docker build \
		    --build-arg APP_VERSION=$IMAGE_TAG \
                    -t $REGISTRY/$IMAGE_OWNER/orbit-beacon-api:$IMAGE_TAG \
		    ./services/api
                    docker build -t $REGISTRY/$IMAGE_OWNER/orbit-beacon-worker:$IMAGE_TAG ./services/worker
                    docker build -t $REGISTRY/$IMAGE_OWNER/orbit-beacon-frontend:$IMAGE_TAG ./services/frontend
                    docker build -t $REGISTRY/$IMAGE_OWNER/orbit-beacon-nginx:$IMAGE_TAG ./nginx
                '''
            }
        }

        stage('Push to GHCR') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'ghcr-credentials',
                    usernameVariable: 'GHCR_USER',
                    passwordVariable: 'GHCR_TOKEN'
                )]) {
                    sh '''
                        set +x
                        echo "$GHCR_TOKEN" | docker login ghcr.io \
                            -u "$GHCR_USER" --password-stdin

                        docker push $REGISTRY/$IMAGE_OWNER/orbit-beacon-api:$IMAGE_TAG
                        docker push $REGISTRY/$IMAGE_OWNER/orbit-beacon-worker:$IMAGE_TAG
                        docker push $REGISTRY/$IMAGE_OWNER/orbit-beacon-frontend:$IMAGE_TAG
                        docker push $REGISTRY/$IMAGE_OWNER/orbit-beacon-nginx:$IMAGE_TAG

                        docker logout ghcr.io
                    '''
                }
            }
        }

        stage('Deploy to EC2') {
            steps {
                sshagent(credentials: ['ec2-deploy-key']) {
                    sh '''
                        set -eu

                        ssh -o StrictHostKeyChecking=no \
                            $EC2_USER@$EC2_HOST \
                            "cd $DEPLOY_DIR && \
                            sed -i 's/^IMAGE_TAG=.*/IMAGE_TAG=$IMAGE_TAG/' .env && \
                            docker compose pull && \
                            docker compose run --rm migrate && \
                            docker compose up -d --remove-orphans"

                    '''
                }
            }
        }
    }

    post {
        success {
            echo 'CI, GHCR publishing, and EC2 deployment completed successfully.'
        }
        failure {
            echo 'Pipeline failed. Check the stage logs.'
        }
        always {
            sh 'docker logout ghcr.io || true'
            cleanWs()
        }
    }
}
