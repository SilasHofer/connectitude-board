#!/bin/bash

set -e

echo "========================================="
echo " Project Installer & Launcher"
echo "========================================="
echo ""

require_sudo() {
    if [ "$EUID" -ne 0 ]; then
        echo "This script requires sudo privileges."
        sudo "$0" "$@"
        exit $?
    fi
}

install_dotnet_mac() {
    if ! command -v dotnet &> /dev/null; then
        echo "Installing .NET 10 SDK..."
        brew install --cask dotnet-sdk
    fi
}

install_dotnet_linux() {
    if ! command -v dotnet &> /dev/null; then
        echo "Installing .NET 10 SDK..."
        apt-get update
        apt-get install -y dotnet-sdk-10.0
    fi
}

install_docker_mac() {
    if ! command -v docker &> /dev/null; then
        echo "Installing Docker Desktop..."
        brew install --cask docker
        echo "Please open Docker Desktop from Applications."
        exit 0
    fi
}

install_docker_linux() {
    if ! command -v docker &> /dev/null; then
        echo "Installing Docker..."
        apt-get update
        apt-get install -y docker.io docker-compose-plugin
        systemctl enable docker
        systemctl start docker
    fi
}

OS="$(uname)"

if [[ "$OS" == "Darwin" ]]; then
    echo "Detected macOS"

    if ! command -v brew &> /dev/null; then
        echo "Installing Homebrew..."
        /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
    fi

    install_docker_mac
    install_dotnet_mac

elif [[ "$OS" == "Linux" ]]; then
    echo "Detected Linux"

    require_sudo "$@"
    install_docker_linux
    install_dotnet_linux

else
    echo "Unsupported OS"
    exit 1
fi

echo "Checking Docker daemon..."

if ! docker info > /dev/null 2>&1; then
    echo "Docker is not running."
    exit 1
fi

echo "Stopping old containers..."
docker compose down

echo "Building and starting project..."
docker compose up --build -d

echo ""
echo "Project is running!"