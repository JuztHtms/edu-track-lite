# Build the React frontend
FROM node:20-alpine AS frontend-build

WORKDIR /app/frontend
COPY frontend/ ./
RUN npm install && npm run build

# Run PHP API and serve the built frontend from the same origin
FROM php:8.2-apache

RUN apt-get update \
    && apt-get install -y --no-install-recommends $PHPIZE_DEPS libssl-dev \
    && pecl install mongodb \
    && docker-php-ext-enable mongodb \
    && a2enmod rewrite \
    && sed -i 's/^Listen 80$/Listen 10000/' /etc/apache2/ports.conf \
    && sed -i 's/<VirtualHost *:80>/<VirtualHost *:10000>/' /etc/apache2/sites-available/000-default.conf \
    && sed -i 's#DocumentRoot /var/www/html#DocumentRoot /var/www/html/public#' /etc/apache2/sites-available/000-default.conf \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

# Install backend dependencies with the MongoDB PHP extension available
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader

# Copy backend source and public PHP API
COPY app/ ./app/
COPY config/ ./config/
COPY database/ ./database/
COPY public/ ./public/
COPY storage/ ./storage/

# Place the compiled React SPA beside the PHP API
COPY --from=frontend-build /app/frontend/dist/ ./public/

RUN printf '%s\n' \
      '<Directory /var/www/html/public>' \
      '    Options FollowSymLinks' \
      '    AllowOverride All' \
      '    Require all granted' \
      '</Directory>' \
      'DirectoryIndex index.html index.php' \
      > /etc/apache2/conf-available/edutrack.conf \
    && a2enconf edutrack \
    && mkdir -p /var/www/html/storage/uploads \
    && chown -R www-data:www-data /var/www/html/storage \
    && chmod -R 775 /var/www/html/storage

EXPOSE 10000

CMD ["apache2-foreground"]
