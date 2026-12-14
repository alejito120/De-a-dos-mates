# De a dos mates — Contexto del Proyecto

Plataforma web escalable de catálogo, carrito con checkout por WhatsApp y panel de gestión para el emprendimiento **De a dos mates** (repositorio `DosMates`).

## Stack Tecnológico
- **Frontend:** Astro (modo SSR con `@astrojs/node`) + islas de React + Tailwind CSS + `nanostores` (carrito persistido en `localStorage`). Puerto dev: `4321`.
- **Backend:** Node.js + Express + TypeScript + Zod + JWT + `multer` (imágenes locales en `backend/uploads/`) + `express-rate-limit`. Puerto dev: `3001`.
- **Base de Datos y ORM:** SQL Server Express (TCP/IP en puerto `1433`, autenticación mixta) + **Prisma ORM**.
- **Estructura:** Monorepo con npm workspaces (`backend/` y `frontend/`).

## Reglas de Negocio y Roles
- **Cliente (público, sin login):**
  - Solo explora el catálogo, filtra por categoría/atributos, ve detalles/precios y agrega productos al carrito.
  - Al presionar **Comprar**, debe completar **Nombre y Apellido** (obligatorios) y luego el sistema registra el pedido en SQL Server y abre WhatsApp (`https://wa.me/5493413633233?text=...`) con el listado del carrito y total.
  - **Sin pasarela de pago** y **sin control de stock** por el momento (solo indicador simple `isAvailable` / `isActive`).
  - **Botón flotante de WhatsApp** fijo abajo a la derecha en toda la tienda para consultas rápidas (usa el número configurable de ventas).
- **Administrador (`/admin`, login JWT):**
  - **CRUD completo de productos** (crear, listar, editar, subir imágenes, eliminar de forma segura sin romper pedidos históricos gracias a snapshots en `OrderItem`).
  - **Categorías escalables:** crear nuevas categorías con su propio `attributeSchema` JSON para sumar nuevos tipos de productos sin migraciones SQL.
  - **Pedidos:** ver historial de pedidos generados hacia WhatsApp, actualizar estados y eliminar pedidos de prueba.
  - **Estadísticas:** dashboard con filtros por período y ranking de **productos más solicitados** (unidades, cantidad de carritos, monto estimado) y demanda por categoría.
  - **Configuración:** editar el número de WhatsApp de ventas (inicial: `5493413633233` / `+54 341 363 3233`) y cambiar contraseña admin.

## Entidades de Productos Actuales
Todos los productos comparten base común (`name`, `slug`, `sku`, `description`, `price`, `compareAtPrice`, `isAvailable`, `isFeatured`, `isActive`, `images`) y validan sus `attributes` dinámicamente contra `Category.attributeSchema`:

1. **Mates (`mates`):**
   - `material` (Calabaza, Algarrobo, Acero inoxidable, Vidrio, Cerámica, etc.)
   - `modelo` (Imperial, Camionero, Torpedo, Criollo, Clásico, etc.)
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
   - `modelo` (Bombilla, Bombillón, Pico de loro, Chata, etc.)
   - `material` (Alpaca, Acero inoxidable, Bronce, Plata, etc.)

## Convenciones Técnicas Clave
- En Prisma + SQL Server no hay `enum` ni `Json` nativo: usar `String` / `@db.NVarChar(Max)` y validar con Zod en Express.
- Evitar errores de múltiples cascadas en SQL Server (`Error 1785`): `ProductImage -> Product` y `OrderItem -> Order` con `onDelete: Cascade`; `OrderItem.productId` nullable con `onDelete: SetNull`.
- Mantener este archivo actualizado cuando se agreguen nuevas entidades, rutas o convenciones importantes.
