# Notas de la panadería — instrucciones

App para hacer, guardar, descargar en PDF e imprimir **notas** de la panadería.
Cada producto lleva su IVA: **4 %** (pan), **10 %** (bollería, pasteles…) u **otro** que se escriba a mano.
Funciona sin internet una vez instalada. Los datos se guardan **en el propio Chromebook**.

Dirección: https://yoan711.github.io/notas-panaderia/

Puede estar instalada a la vez que la app de **Presupuestos** en el mismo Chromebook:
cada una guarda sus propios datos y no se mezclan.

## Instalarla en el Chromebook

1. Abre Chrome y entra en la dirección de arriba.
2. Pulsa el icono de **instalar** de la barra de direcciones (o menú ⋮ → **Transmitir, guardar y compartir → Instalar página como aplicación**).
3. Aparecerá **"Panadería"** (icono marrón con una barra de pan). Clic derecho → **Fijar**.

## Uso

- La primera vez pide los datos de la panadería. Solo una vez.
- **"Hacer una nota nueva"** → cliente, productos (cantidad, medida, precio e **IVA** de cada uno).
  El total separa la base y el IVA de cada tipo (4 %, 10 %…).
- Un producto nuevo copia el IVA del anterior; se cambia en su desplegable. **"Otro…"** para escribir otro IVA.
- **"Elegir de la lista de productos"**: productos típicos con su IVA habitual + los ya usados con su último precio.
- **"Más…"**: descargar en Word, hacer una copia (mismo pedido otro día) o borrar.
- **Copia de seguridad** (abajo en el inicio): una vez al mes, guardarla en Google Drive.

> Los precios se escriben **con el IVA ya incluido** (lo que paga el cliente). La app separa sola
> la base y el IVA: 1 € al 4 % → 0,96 € de base + 0,04 € de IVA.
>
> Los productos y clientes que se escriben se guardan solos en sus listas
> ("Mis productos" y "Elegir un cliente de los de siempre").

## Actualizar la app

Si cambias algún archivo, súbelo a GitHub y cambia `panaderia-v1` por `panaderia-v2` en `sw.js`.
