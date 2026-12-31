# EduTrack PHP API backend. Frontend is deployed separately on Vercel.
FROM php:8.2-apache

RUN apt-get update \
    && apt-get install -y --no-install-recommends $PHPIZE_DEPS libssl-dev unzip \
    && pecl install mongodb \
    && docker-php-ext-enable mongodb \
    && a2enmod rewrite headers \
    && sed -i 's/^Listen 80$/Listen 10000/' /etc/apache2/ports.conf \
    && sed -i 's/:80>/:10000>/' /etc/apache2/sites-available/000-default.conf \
    && sed -i 's#DocumentRoot /var/www/html#DocumentRoot /var/www/html/public#' /etc/apache2/sites-available/000-default.conf \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader

COPY app/ ./app/
COPY config/ ./config/
COPY database/ ./database/
COPY public/ ./public/
COPY storage/ ./storage/

RUN printf '%s\n' \
      '<Directory /var/www/html/public>' \
      '    Options -Indexes +FollowSymLinks' \
      '    AllowOverride All' \
      '    Require all granted' \
      '</Directory>' \
      'DirectoryIndex index.php' \
      > /etc/apache2/conf-available/edutrack.conf \
    && a2enconf edutrack \
    && printf '%s\n' 'upload_max_filesize=10M' 'post_max_size=16M' 'display_errors=Off' 'log_errors=On' > "$PHP_INI_DIR/conf.d/edutrack.ini" \
    && apache2ctl configtest \
    && mkdir -p /var/www/html/storage/uploads \
    && chown -R www-data:www-data /var/www/html/storage \
    && chmod -R 775 /var/www/html/storage

EXPOSE 10000

CMD ["apache2-foreground"]
