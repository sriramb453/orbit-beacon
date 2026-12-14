
pipeline {
    agent any

    options {
        timeout(time: 30, unit: 'MINUTES')
        disableConcurrentBuilds()
        timestamps()
    }

    environment {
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

        stage('Secret Scanning') {
        steps {
        sh '''
            docker run --rm \
                -v "$WORKSPACE:/repo" \
                zricethezav/gitleaks:latest \
                detect \
                --source=/repo \
                --config=/repo/.gitleaks.toml \
                --redact \
                --exit-code 1
        '''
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
                    -t $IMAGE_OWNER/orbit-beacon-api:$IMAGE_TAG \
                    ./services/api

                    docker build \
                    -t $IMAGE_OWNER/orbit-beacon-worker:$IMAGE_TAG \
                    ./services/worker

                    docker build \
                    -t $IMAGE_OWNER/orbit-beacon-frontend:$IMAGE_TAG \
                    ./services/frontend

                    docker build \
                    -t $IMAGE_OWNER/orbit-beacon-nginx:$IMAGE_TAG \
                    ./nginx
                '''
            }
        }

        stage('Push to Docker Hub') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'dockerhub-credentials',
                    usernameVariable: 'DOCKERHUB_USER',
                    passwordVariable: 'DOCKERHUB_TOKEN'
                )]) {
                    sh '''
                        set +x

                        echo "$DOCKERHUB_TOKEN" | docker login \
                            -u "$DOCKERHUB_USER" \
                            --password-stdin

                        docker push $IMAGE_OWNER/orbit-beacon-api:$IMAGE_TAG
                        docker push $IMAGE_OWNER/orbit-beacon-worker:$IMAGE_TAG
                        docker push $IMAGE_OWNER/orbit-beacon-frontend:$IMAGE_TAG
                        docker push $IMAGE_OWNER/orbit-beacon-nginx:$IMAGE_TAG

                        docker logout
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
            echo 'CI, Docker Hub publishing, and EC2 deployment completed successfully.'
        }

        failure {
            echo 'Pipeline failed. Check the stage logs.'
        }

        always {
            sh 'docker logout || true'
            cleanWs()
        }
    }
}
