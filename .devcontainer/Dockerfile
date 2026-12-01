# 办公台云端开发环境：PHP 8.3 + MariaDB + Node 22 + pnpm
FROM mcr.microsoft.com/devcontainers/base:ubuntu-24.04

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
        php8.3-cli \
        php8.3-mysql \
        php8.3-mbstring \
        php8.3-curl \
        php8.3-gd \
        php8.3-intl \
        php8.3-xml \
        php8.3-zip \
        mariadb-server \
        mariadb-client \
        curl \
        ca-certificates \
        git \
        unzip \
    && rm -rf /var/lib/apt/lists/*

# Node 22（Vben 要求 ^22.18 || ^24.12）
RUN curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
    && apt-get install -y nodejs \
    && npm install -g pnpm@11.16.0 \
    && rm -rf /var/lib/apt/lists/*

# MariaDB 运行目录必须属于 mysql 用户，否则 socket 创建失败
RUN mkdir -p /run/mysqld && chown mysql:mysql /run/mysqld && chmod 755 /run/mysqld

# PHP 时区
RUN sed -i 's/^;date.timezone.*/date.timezone = Asia\/Shanghai/' /etc/php/8.3/cli/php.ini || true