# Práctica final DAM — Videojuego multijugador por turnos

Proyecto final de Desarrollo de Aplicaciones Multiplataforma (DAM): videojuego multijugador por turnos con mapa mundial interactivo y combate mediante lanzamiento estratégico de misiles.

## Tecnologías

- Angular y TypeScript en el cliente.
- Java con Spring Boot en el backend (`backend-java/`).
- HTML y CSS para la interfaz.

## Estructura del repositorio

- `src/`: código del cliente Angular.
- `backend-java/`: código del servidor Java.
- `desktop/` y `mobile/`: carpetas del proyecto para las versiones de escritorio y móvil.
- `public/`: recursos públicos de la aplicación.
- `angular.json` y `package.json`: configuración del proyecto Angular y de sus dependencias.

## Ejecución en local

Instala las dependencias del cliente y arranca el servidor de desarrollo de Angular:

```bash
npm install
ng serve
```

Después abre `http://localhost:4200/` en el navegador. Para compilar el cliente:

```bash
ng build
```

El backend Java se encuentra en `backend-java/` y debe ejecutarse por separado para las funciones que dependen del servidor.

## Autor

Ian Fuentes Bastida — [GitHub](https://github.com/ianfb37) · [LinkedIn](https://www.linkedin.com/in/ian-fuentes-bastida-b68757349/)
