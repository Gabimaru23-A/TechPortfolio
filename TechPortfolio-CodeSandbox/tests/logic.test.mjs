import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filtrarProyectos, limpiarCampoContacto, paginar, validarContacto } from '../src/utils/logic.js';

const items = JSON.parse(readFileSync(new URL('../public/data/proyectos.json', import.meta.url), 'utf8'));

test('el catálogo cuenta con 12 proyectos y ocho atributos visibles', () => {
  assert.equal(items.length, 12);
  for (const p of items) {
    for (const campo of ['nombre','categoria','tecnologia','estado','fecha','descripcion','imagen','enlace']) {
      assert.ok(Object.hasOwn(p,campo), `${p.id} sin ${campo}`);
    }
  }
});

test('la paginación muestra 10 proyectos en primera página y 2 en segunda', () => {
  assert.equal(paginar(items,1).visibles.length, 10);
  assert.equal(paginar(items,2).visibles.length, 2);
  assert.equal(paginar(items,1).totalPages, 2);
});

test('los dos filtros se pueden combinar', () => {
  const result = filtrarProyectos(items,{cat:'Desarrollo web',tech:'react'});
  assert.ok(result.length > 0);
  assert.ok(result.every(p => p.categoria==='Desarrollo web' && p.tecnologia.toLowerCase().includes('react')));
});

test('un filtro sin coincidencias devuelve un arreglo vacío', () => {
  assert.equal(filtrarProyectos(items,{cat:'Todas',tech:'tecnologia-inexistente'}).length,0);
});

const contactoValido = {
  nombre: 'Ana', apellidos: 'Muñoz', correo: 'ana@empresa.com.co', telefono: '3105551234', descripcion: 'Interfaz web'
};

test('los campos descartan caracteres no admitidos y respetan su longitud', () => {
  assert.equal(limpiarCampoContacto('nombre', '  José3  Ángel!'), 'José Ángel');
  assert.equal(limpiarCampoContacto('apellidos', 'Muñoz'), 'Muñoz');
  assert.equal(limpiarCampoContacto('apellidos', 'Á'.repeat(25)), 'Á'.repeat(20));
  assert.equal(limpiarCampoContacto('telefono', '+57 310-555-1234 ext'), '573105551234');
  assert.equal(limpiarCampoContacto('descripcion', 'Versión 2, ¡urgente!'), 'Versión 2, ¡urgente!');
});

test('nombre y apellidos admiten tildes y ñ hasta 20 caracteres, incluidos los espacios', () => {
  assert.deepEqual(validarContacto({ ...contactoValido, nombre: 'A'.repeat(10) + ' ' + 'B'.repeat(9) }), {});
  assert.ok(validarContacto({ ...contactoValido, nombre: 'A'.repeat(10) + ' ' + 'B'.repeat(10) }).nombre);
  assert.deepEqual(validarContacto({ ...contactoValido, nombre: 'A\u0301'.repeat(20) }), {});
  assert.deepEqual(validarContacto({ ...contactoValido, nombre: 'Deiby Rodríguez', apellidos: 'De León' }), {});
  assert.ok(validarContacto({ ...contactoValido, nombre: 'Á'.repeat(21) }).nombre);
  for (const apellido of ['De  León', 'Muñoz8', 'Muñoz!', ' Muñoz', '\u0301Muñoz']) {
    assert.ok(validarContacto({ ...contactoValido, apellidos: apellido }).apellidos);
  }
});

test('formulario acepta correos empresariales, personales y con alias', () => {
  for (const correo of ['ana@empresa.com.co', 'ana+ventas@equipo.empresa.co', 'ana@gmail.com', 'ana@hotmail.com']) {
    assert.deepEqual(validarContacto({ ...contactoValido, correo }), {});
  }
});

test('formulario rechaza correos con formato incompleto o incorrecto', () => {
  for (const correo of ['ana@', 'ana@empresa', 'ana..ventas@empresa.co', 'ana@-empresa.co', 'ana@empresa..co', 'ana @empresa.co']) {
    assert.equal(validarContacto({ ...contactoValido, correo }).correo, 'Escribe un correo con formato válido.');
  }
});

test('formulario exige teléfono numérico y una descripción con contenido', () => {
  assert.deepEqual(validarContacto({ ...contactoValido, telefono: '001234', descripcion: 'Consulta' }), {});
  assert.ok(validarContacto({ ...contactoValido, telefono: '+57 3105551234' }).telefono);
  assert.equal(validarContacto({ ...contactoValido, descripcion: ' \n ' }).descripcion, 'Escribe la descripción del proyecto.');
});

test('formulario inválido informa los cinco campos', () => {
  const errores=validarContacto({nombre:'',apellidos:'123',correo:'correo-mal',telefono:'a123',descripcion:' '});
  assert.deepEqual(Object.keys(errores).sort(),['apellidos','correo','descripcion','nombre','telefono']);
});
