# De a dos mates — Contexto del Proyecto

Plataforma web de catálogo, carrito con checkout por WhatsApp y panel de gestión de productos para el emprendimiento **De a dos mates** (repositorio `DosMates`).

## Stack Tecnológico
- **Frontend:** Astro (modo SSR con `@astrojs/node`) + islas de React + Tailwind CSS + `nanostores` (carrito persistido en `localStorage`). Puerto dev: `4321`.
- **Backend:** Node.js + Express + TypeScript + Zod + JWT + `multer` (imágenes locales en `backend/uploads/`) + `express-rate-limit`. Puerto dev: `3001`.
- **Base de Datos y ORM:** SQL Server Express (TCP/IP en puerto `1433`, autenticación mixta) + **Prisma ORM**.
- **Estructura:** Monorepo con npm workspaces (`backend/` y `frontend/`).

## Reglas de Negocio y Roles
- **Cliente (público, sin login):**
  - Header principal con secciones **Inicio** (`/`), **Catálogo** (`/catalogo`), **Nosotros** (`/nosotros`, historia y socios del emprendimiento) y **Curado** (`/tips-curado`, guía paso a paso de curado).
  - Explora el catálogo con filtros específicos por tipo de producto:
    - **Mates:** Precio (orden Mín/Máx y Máx/Mín), Material (`Cuero`, `Cuero crudo`, `Madera`) y Modelo.
    - **Yerbas:** Intensidad (`Suave`, `Fuerte`) y Cantidad (`500g`, `1kg`).
    - **Termos:** Filtrables por Modelo y Color (productos sin stock siguen visibles en catálogo con botón deshabilitado **Sin stock**).
    - **Bombillas:** Tipo (`Bombilla` o `Bombillón`).
  - Al agregar un producto al carrito **no** se abre el drawer automáticamente; el carrito solo se abre al hacer clic en **Carrito**.
  - Al presionar **Comprar**, solicita **Nombre y Apellido** (obligatorios), valida precios en `POST /api/checkout/whatsapp` y abre WhatsApp (`https://wa.me/5493413633233?text=...`) con el listado del carrito y total.
  - **Sin pasarela de pago** y **sin control de stock** por el momento (solo indicador simple `isAvailable` / `isActive`).
  - **Botón flotante de WhatsApp** fijo abajo a la derecha en toda la tienda para consultas rápidas.
- **Administrador (`/admin`, login JWT):**
  - **Productos:** CRUD completo (crear, listar, editar, subir imágenes y eliminar).
  - **Configuración:** editar el número de WhatsApp de ventas (inicial: `5493413633233` / `+54 341 363 3233`), nombre de la tienda, cambiar Gmail/correo de acceso y teléfono de recuperación (`PATCH /api/auth/account`), y cambiar contraseña admin (`PATCH /api/auth/password`).
  - **Recuperación de contraseña:** flujo desde el login (`/admin`) por **Gmail** (SMTP opcional vía `SMTP_*` en `.env`, con código de desarrollo en entorno local) o **número de teléfono** (`POST /api/auth/forgot-password` y `POST /api/auth/reset-password`).

## Entidades de Productos Actuales
Todos los productos comparten base común (`name`, `slug`, `sku`, `description`, `price`, `compareAtPrice`, `isAvailable`, `isFeatured`, `isActive`, `images`) y validan sus `attributes` dinámicamente contra `Category.attributeSchema`:

1. **Mates (`mates`):**
   - `material` (`Cuero`, `Cuero crudo`, `Madera`)
   - `modelo` (`Imperial`, `Camionero`, `Torpedo`, `Criollo`, `Clásico`, extensible)
   - `virolaCincelada` (booleano: Sí / No)
2. **Yerbas (`yerbas`):**
   - `marca` (actuales: `Baldo`, `Sara Tradicional`, `Sara Extra Suave`, `Rei Verde Premium`, editable/extensible)
   - `tipoPalo` (`Despalada`, `Con palo` — las 4 iniciales son despaladas)
   - `intensidad` (`Suave`, `Fuerte`)
   - `peso` (`500g`, `1kg`)
3. **Termos (`termos`):**
   - `marca` (Stanley, Lumilagro, Waterdog, Contigo, Genérico, etc.)
   - `modelo` (Media Manija, Clásico, Bala, Térmico Acero, etc.)
   - `color` (Negro, Verde, Blanco, Acero, Azul, Bordó, etc.)
   - `tipoPico` (Pico cebador, Tapón media vuelta, Tapón clásico, Push, etc.)
   - `capacidadLitros` (número en `L`, ej. `0.5`, `0.75`, `1`, `1.2`, `1.5`)
4. **Bombillas (`bombillas`):**
   - `modelo` (`Bombilla`, `Bombillón`, `Pico de loro`, `Chata`, extensible)
   - `material` (Alpaca, Acero inoxidable, Bronce, Plata, etc.)

## Convenciones Técnicas Clave
- En Prisma + SQL Server no hay `enum` ni `Json` nativo: usar `String` / `@db.NVarChar(Max)` y validar con Zod en Express.
- `ProductImage -> Product` usa `onDelete: Cascade` y `Product -> Category` usa `onDelete: NoAction` para evitar errores de múltiples cascadas en SQL Server (`Error 1785`).
- **Sistema de diseño (`frontend/src/styles/global.css`):** superficie base papel crema (`#FDF9F1`), verde bosque (`#032710` / `#1B3D24`), marrón cuero (`#7E5538`), tipografías `Podkova` (títulos), `Lato` (cuerpo/etiquetas) y `Spline Sans Mono` (precios/cantidades con `tabular-nums`), bordes finos (`outline-variant: #C2C8BF`) y esquinas sutiles (`4px`–`6px`; `9999px` solo en botones circulares de ícono).
- Mantener este archivo actualizado cuando se agreguen o modifiquen entidades, rutas o convenciones importantes.
