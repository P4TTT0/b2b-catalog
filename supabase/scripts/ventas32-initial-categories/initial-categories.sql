-- Initial categories: run once by hand, after the first Ventas 32 sync. It creates the categories that do
-- not exist yet (by slug) and gives a category to the products that have none: first the override of the product,
-- then the one of its rubro and subrubro. A product that already has a category is never touched, so running it again
-- changes nothing.
--
-- Everything happens in one transaction that ends in a rollback unless apply is true:
--   dry run (default): psql -v ON_ERROR_STOP=1 -f initial-categories.sql
--   apply:             psql -v ON_ERROR_STOP=1 -v apply=true -f initial-categories.sql
-- It needs psql (the Supabase SQL editor shows only the last result and has no meta-commands).
\if :{?apply}
\else
  \set apply false
\endif
\set ON_ERROR_STOP on

begin;

-- BEGIN MAPPING (edit it here)
-- Source: the Ventas 32 copy of 2026-11-11, grouped by hand. Refresh it with the next full copy.
create temp table cat_tree (slug text primary key, name text not null, parent_slug text, position int not null) on commit drop;
insert into cat_tree values
  ('adhesivos-y-cintas', 'Adhesivos y cintas', null, 1),
  ('archivo', 'Archivo', null, 2),
  ('arte-y-manualidades', 'Arte y manualidades', null, 3),
  ('carpetas', 'Carpetas', null, 4),
  ('cuadernos-y-agendas', 'Cuadernos y agendas', null, 5),
  ('escolar', 'Escolar', null, 6),
  ('escritura', 'Escritura', null, 7),
  ('jugueteria-y-regaleria', 'Juguetería y regalería', null, 8),
  ('libros-comerciales', 'Libros comerciales', null, 9),
  ('oficina', 'Oficina', null, 10),
  ('papeles', 'Papeles', null, 11),
  ('adhesivos-en-barra', 'Adhesivos en barra', 'adhesivos-y-cintas', 1),
  ('adhesivos-vinilicos', 'Adhesivos vinílicos', 'adhesivos-y-cintas', 2),
  ('cintas-adhesivas', 'Cintas adhesivas', 'adhesivos-y-cintas', 3),
  ('cintas-de-embalaje', 'Cintas de embalaje', 'adhesivos-y-cintas', 4),
  ('cintas-de-papel', 'Cintas de papel', 'adhesivos-y-cintas', 5),
  ('portarrollos-y-racionadores', 'Portarrollos y racionadores', 'adhesivos-y-cintas', 6),
  ('siliconas-y-pistolas', 'Siliconas y pistolas', 'adhesivos-y-cintas', 7),
  ('arandelas-y-aros', 'Arandelas y aros', 'archivo', 1),
  ('biblioratos', 'Biblioratos', 'archivo', 2),
  ('cajas-de-archivo', 'Cajas de archivo', 'archivo', 3),
  ('clasificadores', 'Clasificadores', 'archivo', 4),
  ('folios', 'Folios', 'archivo', 5),
  ('fundas-y-rollos-de-nylon', 'Fundas y rollos de nylon', 'archivo', 6),
  ('indices-y-separadores', 'Índices y separadores', 'archivo', 7),
  ('tubos-portaplanos', 'Tubos portaplanos', 'archivo', 8),
  ('accesorios-de-pintura', 'Accesorios de pintura', 'arte-y-manualidades', 1),
  ('acuarelas', 'Acuarelas', 'arte-y-manualidades', 2),
  ('bastidores-y-atriles', 'Bastidores y atriles', 'arte-y-manualidades', 3),
  ('brillantinas', 'Brillantinas', 'arte-y-manualidades', 4),
  ('chapadur', 'Chapadur', 'arte-y-manualidades', 5),
  ('crayones', 'Crayones', 'arte-y-manualidades', 6),
  ('goma-eva', 'Goma eva', 'arte-y-manualidades', 7),
  ('hilos', 'Hilos', 'arte-y-manualidades', 8),
  ('insumos-para-manualidades', 'Insumos para manualidades', 'arte-y-manualidades', 9),
  ('libros-para-colorear-y-actividades', 'Libros para colorear y actividades', 'arte-y-manualidades', 10),
  ('masas-y-arcillas', 'Masas y arcillas', 'arte-y-manualidades', 11),
  ('oleos', 'Óleos', 'arte-y-manualidades', 12),
  ('pinceles', 'Pinceles', 'arte-y-manualidades', 13),
  ('pinturas-acrilicas', 'Pinturas acrílicas', 'arte-y-manualidades', 14),
  ('pinturas-para-tela', 'Pinturas para tela', 'arte-y-manualidades', 15),
  ('temperas', 'Témperas', 'arte-y-manualidades', 16),
  ('carpetas-colgantes', 'Carpetas colgantes', 'carpetas', 1),
  ('carpetas-con-elastico', 'Carpetas con elástico', 'carpetas', 2),
  ('carpetas-con-folios', 'Carpetas con folios', 'carpetas', 3),
  ('carpetas-de-cartulina', 'Carpetas de cartulina', 'carpetas', 4),
  ('carpetas-de-fibra-y-prespan', 'Carpetas de fibra y prespán', 'carpetas', 5),
  ('carpetas-ecologicas-y-forradas', 'Carpetas ecológicas y forradas', 'carpetas', 6),
  ('carpetas-escolares', 'Carpetas escolares', 'carpetas', 7),
  ('carpetas-plasticas', 'Carpetas plásticas', 'carpetas', 8),
  ('agendas', 'Agendas', 'cuadernos-y-agendas', 1),
  ('cuadernos', 'Cuadernos', 'cuadernos-y-agendas', 2),
  ('libretas-y-anotadores', 'Libretas y anotadores', 'cuadernos-y-agendas', 3),
  ('canoplas-y-loncheras', 'Canoplas y loncheras', 'escolar', 1),
  ('diccionarios', 'Diccionarios', 'escolar', 2),
  ('forros-y-laminados', 'Forros y laminados', 'escolar', 3),
  ('geometria-y-compases', 'Geometría y compases', 'escolar', 4),
  ('gomas-de-borrar', 'Gomas de borrar', 'escolar', 5),
  ('material-didactico', 'Material didáctico', 'escolar', 6),
  ('mochilas', 'Mochilas', 'escolar', 7),
  ('pizarras-tizas-y-borradores', 'Pizarras, tizas y borradores', 'escolar', 8),
  ('portablocks-y-portatableros', 'Portablocks y portatableros', 'escolar', 9),
  ('sacapuntas', 'Sacapuntas', 'escolar', 10),
  ('tijeras', 'Tijeras', 'escolar', 11),
  ('boligrafos', 'Bolígrafos', 'escritura', 1),
  ('correctores', 'Correctores', 'escritura', 2),
  ('lapiceras', 'Lapiceras', 'escritura', 3),
  ('lapices-de-colores', 'Lápices de colores', 'escritura', 4),
  ('lapices-negros', 'Lápices negros', 'escritura', 5),
  ('marcadores-al-agua', 'Marcadores al agua', 'escritura', 6),
  ('marcadores-para-pizarra', 'Marcadores para pizarra', 'escritura', 7),
  ('marcadores-permanentes', 'Marcadores permanentes', 'escritura', 8),
  ('microfibras-y-estilografos', 'Microfibras y estilógrafos', 'escritura', 9),
  ('portaminas-y-minas', 'Portaminas y minas', 'escritura', 10),
  ('repuestos-de-tinta', 'Repuestos de tinta', 'escritura', 11),
  ('resaltadores', 'Resaltadores', 'escritura', 12),
  ('juegos-y-juguetes', 'Juegos y juguetes', 'jugueteria-y-regaleria', 1),
  ('regaleria', 'Regalería', 'jugueteria-y-regaleria', 2),
  ('stickers-y-pines', 'Stickers y pines', 'jugueteria-y-regaleria', 3),
  ('varios', 'Varios', 'jugueteria-y-regaleria', 4),
  ('libros-contables', 'Libros contables', 'libros-comerciales', 1),
  ('libros-copiadores', 'Libros copiadores', 'libros-comerciales', 2),
  ('libros-de-actas', 'Libros de actas', 'libros-comerciales', 3),
  ('libros-de-iva', 'Libros de IVA', 'libros-comerciales', 4),
  ('libros-varios', 'Libros varios', 'libros-comerciales', 5),
  ('talonarios', 'Talonarios', 'libros-comerciales', 6),
  ('abrochadoras-y-clavadoras', 'Abrochadoras y clavadoras', 'oficina', 1),
  ('accesorios-de-escritorio', 'Accesorios de escritorio', 'oficina', 2),
  ('anillado', 'Anillado', 'oficina', 3),
  ('apretapapeles', 'Apretapapeles', 'oficina', 4),
  ('bandas-elasticas', 'Bandas elásticas', 'oficina', 5),
  ('bandejas-y-cestos', 'Bandejas y cestos', 'oficina', 6),
  ('broches-y-sacabroches', 'Broches y sacabroches', 'oficina', 7),
  ('calculadoras', 'Calculadoras', 'oficina', 8),
  ('chinches-y-alfileres', 'Chinches y alfileres', 'oficina', 9),
  ('clips-y-portaclips', 'Clips y portaclips', 'oficina', 10),
  ('cutters-y-guillotinas', 'Cutters y guillotinas', 'oficina', 11),
  ('mostrador-y-comercio', 'Mostrador y comercio', 'oficina', 12),
  ('perforadores', 'Perforadores', 'oficina', 13),
  ('plastificado', 'Plastificado', 'oficina', 14),
  ('sellos-y-almohadillas', 'Sellos y almohadillas', 'oficina', 15),
  ('blocks-y-hojas-de-dibujo', 'Blocks y hojas de dibujo', 'papeles', 1),
  ('cartones', 'Cartones', 'papeles', 2),
  ('cartulinas', 'Cartulinas', 'papeles', 3),
  ('etiquetas', 'Etiquetas', 'papeles', 4),
  ('fichas-tacos-y-tarjetas', 'Fichas, tacos y tarjetas', 'papeles', 5),
  ('notas-adhesivas-y-senaladores', 'Notas adhesivas y señaladores', 'papeles', 6),
  ('papel-carbonico', 'Papel carbónico', 'papeles', 7),
  ('papel-de-regalo-y-madera', 'Papel de regalo y madera', 'papeles', 8),
  ('papel-fotografico', 'Papel fotográfico', 'papeles', 9),
  ('papel-notarial', 'Papel notarial', 'papeles', 10),
  ('papeles-de-colores', 'Papeles de colores', 'papeles', 11),
  ('resmas', 'Resmas', 'papeles', 12),
  ('sobres', 'Sobres', 'papeles', 13);

-- Rubro and subrubro code of Ventas 32 (plain numeric text, as the sync stores them) to a category and subcategory.
create temp table cat_map (rubro_code text not null, subrubro_code text not null, category text not null, subcategory text not null, primary key (rubro_code, subrubro_code)) on commit drop;
insert into cat_map values
  ('3', '3', 'Escolar', 'Material didáctico'), -- ABACOS / ABACOS
  ('7', '12', 'Oficina', 'Abrochadoras y clavadoras'), -- ABROCHADORAS / ABROCH.GRAP
  ('7', '14', 'Oficina', 'Abrochadoras y clavadoras'), -- ABROCHADORAS / ABROCH.IMPORTADAS
  ('7', '16', 'Oficina', 'Abrochadoras y clavadoras'), -- ABROCHADORAS / ABROCH.MIT
  ('7', '26', 'Oficina', 'Abrochadoras y clavadoras'), -- ABROCHADORAS / ABROCH.SUPER BS
  ('12', '59', 'Adhesivos y cintas', 'Adhesivos en barra'), -- ADHESIVOS / ADHESIVO EN BARRA
  ('12', '67', 'Adhesivos y cintas', 'Adhesivos vinílicos'), -- ADHESIVOS / ADHESIVOS VINILICOS
  ('12', '69', 'Adhesivos y cintas', 'Siliconas y pistolas'), -- ADHESIVOS / ADHESIVO DE SILICONA
  ('13', '68', 'Arte y manualidades', 'Acuarelas'), -- ACUARELAS / VARIAS
  ('14', '4', 'Cuadernos y agendas', 'Agendas'), -- AGENDAS / AGENDAS VARIAS
  ('17', '76', 'Oficina', 'Chinches y alfileres'), -- ALFILERES / ALFILERES
  ('26', '88', 'Oficina', 'Sellos y almohadillas'), -- ALMOHADILLAS / ALMOHADILLAS
  ('29', '96', 'Oficina', 'Apretapapeles'), -- APRIETA PAPELES / AP.PAP.WB
  ('36', '114', 'Archivo', 'Arandelas y aros'), -- ARANDELAS / ARANDELAS DE CARTON
  ('59', '117', 'Arte y manualidades', 'Masas y arcillas'), -- ARCILLA P/MODELAR / ARCILLA P/MODELAR
  ('67', '124', 'Archivo', 'Arandelas y aros'), -- AROS P/CARPETAS / AROS
  ('69', '126', 'Juguetería y regalería', 'Regalería'), -- ARTICULOS REGALERIA / ARTICULOS REGALERIA
  ('70', '125', 'Juguetería y regalería', 'Varios'), -- ARTICULOS VARIOS / ARTICULOS VARIOS
  ('71', '127', 'Oficina', 'Bandas elásticas'), -- BANDAS ELASTICAS / BANDAS
  ('72', '128', 'Oficina', 'Bandejas y cestos'), -- BANDEJAS PAPELERA OF / BANDEJAS PAPELERA
  ('73', '89', 'Escolar', 'Material didáctico'), -- BANDERAS / BANDERAS
  ('74', '141', 'Arte y manualidades', 'Bastidores y atriles'), -- BASTIDORES / BASTIDORES
  ('76', '147', 'Archivo', 'Biblioratos'), -- BIBLIORATOS / BIBLIORATOS
  ('78', '152', 'Papeles', 'Blocks y hojas de dibujo'), -- BLOCKS / VARIOS
  ('81', '171', 'Escritura', 'Bolígrafos'), -- BOLIGRAFOS / BOLIGRAFOS VARIOS
  ('81', '229', 'Escritura', 'Bolígrafos'), -- BOLIGRAFOS / BOLIGRAFOS UNI-SA-S
  ('84', '287', 'Juguetería y regalería', 'Regalería'), -- BOLSAS / FANTASIA
  ('86', '324', 'Escolar', 'Pizarras, tizas y borradores'), -- BORRADORES / BORRADORES
  ('87', '327', 'Arte y manualidades', 'Brillantinas'), -- BRILLANTINA / BTINA.MINIGLAS SURT.
  ('88', '326', 'Oficina', 'Broches y sacabroches'), -- BROCHES / BROCHES IMPORTADOS
  ('88', '331', 'Oficina', 'Broches y sacabroches'), -- BROCHES / BROCHES DORADOS
  ('88', '333', 'Oficina', 'Broches y sacabroches'), -- BROCHES / BROCHES NEPACO
  ('88', '339', 'Oficina', 'Broches y sacabroches'), -- BROCHES / BROCHES GRAP
  ('88', '362', 'Oficina', 'Broches y sacabroches'), -- BROCHES / BROCHES MIT
  ('88', '366', 'Oficina', 'Broches y sacabroches'), -- BROCHES / BROCHES BULIT
  ('91', '369', 'Archivo', 'Cajas de archivo'), -- CAJAS DE ARCHIVO / CARTON T/VOLCADA
  ('91', '377', 'Archivo', 'Cajas de archivo'), -- CAJAS DE ARCHIVO / FIBRA NEGRA
  ('91', '391', 'Archivo', 'Cajas de archivo'), -- CAJAS DE ARCHIVO / CARP.3/SOL.C/ELAST.
  ('93', '381', 'Oficina', 'Calculadoras'), -- CALCULADORAS / IMPORTADAS
  ('96', '383', 'Escolar', 'Canoplas y loncheras'), -- CANOPLAS / DE TELA
  ('98', '388', 'Carpetas', 'Carpetas escolares'), -- CARPETAS / CARP.C/LAM.Y F/PLAST
  ('98', '391', 'Carpetas', 'Carpetas con elástico'), -- CARPETAS / CARP.3/SOL.C/ELAST.
  ('98', '393', 'Carpetas', 'Carpetas plásticas'), -- CARPETAS / CARP.C/SUJET.LATERAL
  ('98', '399', 'Carpetas', 'Carpetas colgantes'), -- CARPETAS / CARP.COLGANTES
  ('98', '404', 'Carpetas', 'Carpetas con folios'), -- CARPETAS / CARP.C/FOLIOS
  ('98', '408', 'Carpetas', 'Carpetas plásticas'), -- CARPETAS / CARP.C/VAINA
  ('98', '411', 'Carpetas', 'Carpetas ecológicas y forradas'), -- CARPETAS / CARP.FORRADAS Y ECOL
  ('98', '413', 'Carpetas', 'Carpetas de cartulina'), -- CARPETAS / CARP.CARTULINA UO
  ('98', '414', 'Carpetas', 'Carpetas de cartulina'), -- CARPETAS / CARP.CART.PLODER
  ('98', '415', 'Carpetas', 'Carpetas de fibra y prespán'), -- CARPETAS / CARP.F/N ECONOM.
  ('98', '417', 'Carpetas', 'Carpetas de fibra y prespán'), -- CARPETAS / CARP.F/N UO
  ('98', '428', 'Carpetas', 'Carpetas de fibra y prespán'), -- CARPETAS / CARP.SIMIL PRESPHAN
  ('98', '432', 'Carpetas', 'Carpetas plásticas'), -- CARPETAS / CARP.EN L
  ('98', '436', 'Carpetas', 'Carpetas colgantes'), -- CARPETAS / CARP.INTERIOR P/COLG
  ('98', '438', 'Carpetas', 'Carpetas plásticas'), -- CARPETAS / CARP.BASE OPACA T/T
  ('98', '440', 'Carpetas', 'Carpetas plásticas'), -- CARPETAS / CARP.PLASTICA RAB
  ('111', '452', 'Papeles', 'Cartones'), -- CARTON / CARTON P/BINGO
  ('111', '454', 'Papeles', 'Cartones'), -- CARTON / CARTON MICROCORR.
  ('111', '458', 'Papeles', 'Cartones'), -- CARTON / CARTON GRIS
  ('114', '460', 'Escritura', 'Repuestos de tinta'), -- CARTUCHOS DE TINTA / VARIOS
  ('117', '464', 'Papeles', 'Cartulinas'), -- CARTULINAS / CARTULINAS
  ('124', '466', 'Oficina', 'Bandejas y cestos'), -- CESTOS PAPELEROS / CESTOS
  ('127', '468', 'Arte y manualidades', 'Chapadur'), -- CHAPADUR / ENTELADO
  ('127', '470', 'Arte y manualidades', 'Chapadur'), -- CHAPADUR / PINTADO
  ('129', '472', 'Oficina', 'Chinches y alfileres'), -- CHINCHES / IMPORTADAS
  ('141', '474', 'Adhesivos y cintas', 'Cintas adhesivas'), -- CTAS ADH/ESC/CALC. / CINTAS 12MM Y 60MM
  ('141', '476', 'Adhesivos y cintas', 'Cintas de papel'), -- CTAS ADH/ESC/CALC. / CINTAS DE PAPEL X50M
  ('141', '478', 'Adhesivos y cintas', 'Cintas de embalaje'), -- CTAS ADH/ESC/CALC. / CINTAS DE EMPAQUE
  ('141', '480', 'Oficina', 'Mostrador y comercio'), -- CTAS ADH/ESC/CALC. / CINTAS P/MAQ.ESC/CAL
  ('147', '482', 'Oficina', 'Cutters y guillotinas'), -- CIZALLAS/CORTADORAS / GUILLOTINAS
  ('149', '485', 'Archivo', 'Clasificadores'), -- CLASIFICADORES / CLASIFICADORES
  ('152', '487', 'Oficina', 'Abrochadoras y clavadoras'), -- CLAVADORAS / CLAVADORAS
  ('155', '489', 'Oficina', 'Clips y portaclips'), -- CLIPS / CLIPS
  ('157', '491', 'Escolar', 'Geometría y compases'), -- COMPACES / COMPACES
  ('159', '495', 'Escritura', 'Correctores'), -- CORRECTORES / LIQUIDOS
  ('166', '497', 'Oficina', 'Cutters y guillotinas'), -- CORTANTES / (CUTTER)
  ('168', '499', 'Arte y manualidades', 'Crayones'), -- CRAYONES / CRAYONES
  ('172', '512', 'Cuadernos y agendas', 'Cuadernos'), -- CUADERNOS / CUADERNO
  ('174', '514', 'Escolar', 'Geometría y compases'), -- ELEM.GEOMETRIA / ELEMENTOS GEOM.Y DID
  ('181', '521', 'Papeles', 'Etiquetas'), -- ETIQUETAS / ASTRONAUTA
  ('184', '527', 'Oficina', 'Mostrador y comercio'), -- EXPENDEDORA DE NROS. / EXPENDEDORA
  ('187', '529', 'Papeles', 'Fichas, tacos y tarjetas'), -- FICHAS / FICHAS
  ('282', '533', 'Archivo', 'Folios'), -- FOLIOS / FOLIOS IMPORTADOS
  ('282', '535', 'Archivo', 'Folios'), -- FOLIOS / FOLIOS VARIOS
  ('284', '537', 'Archivo', 'Fundas y rollos de nylon'), -- FUNDAS Y ROLLO/NYLON / FUNDAS Y ROLLO/NYLON
  ('287', '539', 'Arte y manualidades', 'Goma eva'), -- GOMA EVA / NACIONAL
  ('321', '545', 'Escolar', 'Gomas de borrar'), -- GOMAS DE BORRAR / GOMAS
  ('324', '547', 'Arte y manualidades', 'Hilos'), -- HILOS / ALGODON
  ('324', '549', 'Arte y manualidades', 'Hilos'), -- HILOS / HILO SISAL
  ('324', '552', 'Arte y manualidades', 'Hilos'), -- HILOS / HILO POLIPROPILENO
  ('326', '554', 'Oficina', 'Plastificado'), -- HOJAS P/PLASTIF. / HOJAS PLAST.FR/CAL.
  ('327', '557', 'Papeles', 'Blocks y hojas de dibujo'), -- HOJAS DE PAPEL / HOJAS PARA DIBUJO
  ('327', '559', 'Papeles', 'Papel de regalo y madera'), -- HOJAS DE PAPEL / HOJAS PAPEL MADERA
  ('328', '556', 'Oficina', 'Accesorios de escritorio'), -- IDENTIFICADORES / IDENTIFICADORES
  ('331', '558', 'Archivo', 'Índices y separadores'), -- INDICES / DE CARTULINA
  ('333', '564', 'Escolar', 'Forros y laminados'), -- LAMINADOS / MAC / REXON 45 CM
  ('334', '567', 'Escritura', 'Lapiceras'), -- LAPICERA / LAPICERAS IMPORTADAS
  ('335', '568', 'Escritura', 'Lápices negros'), -- LAPICES / LAPICES NEGROS
  ('335', '570', 'Escritura', 'Lápices de colores'), -- LAPICES / LAPICES COLOR
  ('336', '571', 'Cuadernos y agendas', 'Libretas y anotadores'), -- LIBRETAS / LIBRETAS
  ('337', '572', 'Libros comerciales', 'Libros de actas'), -- LIBROS VARIOS / LBROS CLOCHETE-17X26
  ('337', '574', 'Libros comerciales', 'Libros de actas'), -- LIBROS VARIOS / LIBROS CORONA-22X33
  ('337', '576', 'Libros comerciales', 'Libros varios'), -- LIBROS VARIOS / LIBROS VARIOS
  ('337', '578', 'Libros comerciales', 'Libros copiadores'), -- LIBROS VARIOS / LIBROS COPIADORES
  ('337', '580', 'Libros comerciales', 'Libros contables'), -- LIBROS VARIOS / LIB.CONT.CH/GDE/AP.
  ('337', '582', 'Libros comerciales', 'Libros de IVA'), -- LIBROS VARIOS / LIBROS DE IVA
  ('337', '583', 'Libros comerciales', 'Libros de IVA'), -- LIBROS VARIOS / LIB.REG.AUTOM.T/F
  ('339', '584', 'Escolar', 'Diccionarios'), -- LIBROS VARIOS / LIBROS DICCIO ETC
  ('340', '585', 'Escolar', 'Material didáctico'), -- LUPAS / LUPAS
  ('362', '592', 'Escritura', 'Marcadores al agua'), -- MARCADORES / MARCADOR AL AGUA
  ('362', '594', 'Escritura', 'Marcadores para pizarra'), -- MARCADORES / PARA PIZARRA
  ('362', '596', 'Escritura', 'Marcadores permanentes'), -- MARCADORES / MARCADOR PERMANENTE
  ('363', '600', 'Arte y manualidades', 'Accesorios de pintura'), -- MESCLADORES / MESCLADORES
  ('364', '604', 'Escritura', 'Microfibras y estilógrafos'), -- MICRO FIBRA / MICRO FIBRA
  ('366', '606', 'Escritura', 'Portaminas y minas'), -- MINAS / MINAS
  ('368', '608', 'Escolar', 'Mochilas'), -- MOCHILAS / MOCHILAS
  ('371', '610', 'Oficina', 'Accesorios de escritorio'), -- MOJADEDOS / MOJADEDOS
  ('372', '612', 'Papeles', 'Notas adhesivas y señaladores'), -- NOTAS ADHESIVAS / NOTAS ADHESIVAS
  ('373', '613', 'Juguetería y regalería', 'Regalería'), -- MOÑOS / MOÑOS
  ('374', '614', 'Oficina', 'Accesorios de escritorio'), -- ORGANIZADORES / ORGANIZADORES
  ('376', '423', 'Papeles', 'Papel de regalo y madera'), -- PAPELES VARIOS / PAPEL DE REGALO
  ('376', '427', 'Papeles', 'Papeles de colores'), -- PAPELES VARIOS / PAPEL CELOFAN
  ('376', '616', 'Papeles', 'Papel carbónico'), -- PAPELES VARIOS / PAPEL CARBONICO
  ('376', '618', 'Papeles', 'Papeles de colores'), -- PAPELES VARIOS / PAPEL CREPE
  ('376', '619', 'Papeles', 'Papeles de colores'), -- PAPELES VARIOS / PAPELES SEDA
  ('376', '620', 'Papeles', 'Papel fotográfico'), -- PAPELES VARIOS / PAPEL FOTOGRAFICO
  ('376', '621', 'Papeles', 'Papeles de colores'), -- PAPELES VARIOS / PAPEL GLASE
  ('376', '626', 'Papeles', 'Papel notarial'), -- PAPELES VARIOS / PAPEL NOTARIAL
  ('381', '630', 'Oficina', 'Perforadores'), -- PERFORADORES / PERFORADOR B/MADERA
  ('381', '636', 'Oficina', 'Perforadores'), -- PERFORADORES / PERFORADOR IMPORT.
  ('381', '638', 'Oficina', 'Perforadores'), -- PERFORADORES / PERFORADOR MIT
  ('381', '642', 'Oficina', 'Perforadores'), -- PERFORADORES / PERFORADOR SUPER BS
  ('383', '644', 'Arte y manualidades', 'Pinceles'), -- PINCELES / PINCELES
  ('383', '645', 'Arte y manualidades', 'Pinceles'), -- PINCELES / PINCELES ARTISTICOS
  ('384', '645', 'Arte y manualidades', 'Pinceles'), -- PINCELETAS / PINCELES ARTISTICOS
  ('385', '646', 'Oficina', 'Accesorios de escritorio'), -- PINCHAPAPELES / PINCHAPAPELES
  ('386', '74', 'Arte y manualidades', 'Bastidores y atriles'), -- PINTURAS / ATRILES
  ('386', '650', 'Arte y manualidades', 'Pinturas acrílicas'), -- PINTURAS / PINTURA ACRILICA
  ('386', '651', 'Arte y manualidades', 'Pinturas acrílicas'), -- PINTURAS / PINT.ACRILICA METAL
  ('386', '653', 'Arte y manualidades', 'Óleos'), -- PINTURAS / PINTURA AL OLEO
  ('386', '658', 'Arte y manualidades', 'Pinturas para tela'), -- PINTURAS / PARA TELA COMUN 37ML
  ('386', '659', 'Arte y manualidades', 'Accesorios de pintura'), -- PINTURAS / ACCESORIOS
  ('386', '664', 'Arte y manualidades', 'Pinturas para tela'), -- PINTURAS / PARA TELA METALIZ.
  ('388', '666', 'Adhesivos y cintas', 'Siliconas y pistolas'), -- PISTOLAS / PISTOLAS ERPA
  ('391', '668', 'Escolar', 'Pizarras, tizas y borradores'), -- PIZARRONES / PIZARRONES
  ('393', '19', 'Escolar', 'Portablocks y portatableros'), -- PLACA PORTABLOCK / PLACA POTABLOCK
  ('399', '676', 'Arte y manualidades', 'Masas y arcillas'), -- PLASTILINA / PLASTILINA MODEL
  ('400', '688', 'Oficina', 'Accesorios de escritorio'), -- PORTALAPICES / PORTALAPICES
  ('408', '682', 'Oficina', 'Clips y portaclips'), -- PORTACLIPS / PORTACLIPS
  ('411', '684', 'Escolar', 'Portablocks y portatableros'), -- PORTATABLEROS / PORTATABLEROS
  ('417', '690', 'Escritura', 'Portaminas y minas'), -- PORTAMINAS / PORTAMINAS
  ('419', '692', 'Adhesivos y cintas', 'Portarrollos y racionadores'), -- PORTARROLLOS / PORTARROLLOS
  ('421', '694', 'Oficina', 'Sellos y almohadillas'), -- PORTASELLOS / PORTASELLOS
  ('424', '696', 'Oficina', 'Accesorios de escritorio'), -- PORTATACO CALENDARIO / PORTATACO CALENDARIO
  ('428', '698', 'Adhesivos y cintas', 'Portarrollos y racionadores'), -- RACIONADORES / P/CINTA EMPAQUE
  ('432', '707', 'Oficina', 'Cutters y guillotinas'), -- REPUESTOS / REPUESTO P/CUTTER
  ('434', '709', 'Escritura', 'Resaltadores'), -- RESALTADORES / RESALTADORES
  ('438', '714', 'Papeles', 'Resmas'), -- ROLLOS / ROLLO P/FAX
  ('438', '716', 'Oficina', 'Mostrador y comercio'), -- ROLLOS / ROLLO P/EXPENDEDORA
  ('438', '718', 'Oficina', 'Mostrador y comercio'), -- ROLLOS / ROLLO P/ETIQUETADORA
  ('438', '720', 'Papeles', 'Resmas'), -- ROLLOS / P/MAQUINA
  ('440', '722', 'Oficina', 'Broches y sacabroches'), -- SACABROCHES / SACABROCHES
  ('442', '724', 'Escolar', 'Sacapuntas'), -- SACAPUNTAS / SACAPUNTAS
  ('444', '728', 'Oficina', 'Sellos y almohadillas'), -- SELLOS / SELLOS IMPORTADOS
  ('446', '730', 'Archivo', 'Índices y separadores'), -- SEPARADORES / CARTULINA
  ('449', '734', 'Papeles', 'Notas adhesivas y señaladores'), -- SEÑALADORES / SEÑALADOR ISOFIT
  ('451', '358', 'Papeles', 'Sobres'), -- SOBRES / SOBRES CON HILO
  ('451', '738', 'Papeles', 'Sobres'), -- SOBRES / SOBRES COMERCIALES
  ('451', '742', 'Papeles', 'Sobres'), -- SOBRES / SOBRES MANILA
  ('451', '744', 'Papeles', 'Sobres'), -- SOBRES / SOBRES OBRA
  ('453', '746', 'Papeles', 'Fichas, tacos y tarjetas'), -- TACOS / TACOS
  ('455', '748', 'Libros comerciales', 'Talonarios'), -- TALONARIOS / TALONARIO SUTAL
  ('455', '752', 'Libros comerciales', 'Talonarios'), -- TALONARIOS / TALONARIO
  ('455', '755', 'Libros comerciales', 'Talonarios'), -- TALONARIOS / TALONARIO GDARROPA.
  ('457', '754', 'Escritura', 'Repuestos de tinta'), -- TANQUES / P/BOLIGRAFOS
  ('460', '757', 'Papeles', 'Fichas, tacos y tarjetas'), -- TARJETAS / TARJETAS BLCAS.X100U
  ('461', '758', 'Oficina', 'Accesorios de escritorio'), -- TARJETEROS / TARJETEROS
  ('463', '760', 'Arte y manualidades', 'Témperas'), -- TEMPERAS / TEMPERA MODEL
  ('465', '762', 'Escolar', 'Tijeras'), -- TIJERAS / TIJERAS
  ('467', '766', 'Oficina', 'Sellos y almohadillas'), -- TINTA / P/SELLOS
  ('469', '768', 'Escolar', 'Pizarras, tizas y borradores'), -- TIZAS / TIZAS
  ('480', '778', 'Archivo', 'Tubos portaplanos'), -- TUBO PORTAPLANO / TUBO PORTAPLANOS
  ('900', '900', 'Arte y manualidades', 'Masas y arcillas'); -- YESO / YESO

-- Products that go to another category than their rubro says. It applies only while the product still has the
-- expected name: the client reuses codes, so a renamed one is another product now.
create temp table cat_override (code text primary key, expected_name text not null, category text not null, subcategory text not null) on commit drop;
insert into cat_override values
  ('215053', 'SQUISHY CHOCOLATE', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('216009', 'SQUISHY CROISSANT 63 GRS', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('268030', 'TAZA MAGICA', 'Juguetería y regalería', 'Regalería'),
  ('600021', 'LIBRO AVENTURAS EN NUMEROS', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('600025', 'SET KIRUKI CODIGO 300012', 'Juguetería y regalería', 'Varios'),
  ('490102', 'FLAUTA MEMORIS', 'Escolar', 'Material didáctico'),
  ('490200', 'ASIGNATURAS ESCOLARES X6 SUR', 'Papeles', 'Etiquetas'),
  ('490204', 'BORRATINTA PIZZINI X 36 UNIDADES', 'Escritura', 'Correctores'),
  ('286300', 'BLISTER DE POSA VASOS X6', 'Juguetería y regalería', 'Regalería'),
  ('241137', 'LIBRO MANDALA SER INTERIOR', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('490205', 'CAJITAS DE CD PLASTICAS', 'Oficina', 'Accesorios de escritorio'),
  ('21199', 'SET KIRUKI CODIGO 300005', 'Juguetería y regalería', 'Varios'),
  ('240179', 'SET KIRUKI CODIGO 300010', 'Juguetería y regalería', 'Varios'),
  ('490206', 'PULSERAS ARGENTINA TUBO X 12', 'Juguetería y regalería', 'Regalería'),
  ('490207', 'PALITO DE HELADO NATURAL X 50', 'Arte y manualidades', 'Insumos para manualidades'),
  ('490211', 'CAJAS DE SEGURIDAD 6" 15X11X8 CM', 'Oficina', 'Mostrador y comercio'),
  ('490212', 'CAJAS DE SEGURIDAD 8" 20X15X8 CM', 'Oficina', 'Mostrador y comercio'),
  ('490213', 'CAJAS DE SEGURIDAD 10" 25X18X8CM', 'Oficina', 'Mostrador y comercio'),
  ('490214', 'CAJAS DE SEGURIDAD 12" 30X23X9CM', 'Oficina', 'Mostrador y comercio'),
  ('206092', 'SET KIRUKI CODIGO 300011', 'Juguetería y regalería', 'Varios'),
  ('490210', 'STIKER REFLEC EMOJI X 4', 'Juguetería y regalería', 'Stickers y pines'),
  ('490215', 'STIKER REXON STICK&GO HOLORESIN', 'Juguetería y regalería', 'Stickers y pines'),
  ('490220', 'JUEGO DE LOTERIA INDROP', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('490221', 'JUEGO DE LETRAGRAMA INDROP', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('490223', 'JUEGO DE LUDO INDROP', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('490224', 'JUEGO DAMA INDROP', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('490225', 'JUEGO DE AJEDREZ INDROP', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('490226', 'JUEGOS DOMINO 28 FICHAS', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190500', 'MASCOTA INFANTIL BABY PEST', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190504', 'LIBRO P/PINTAR PEKE', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('190505', 'BLOQUES PIZZINI X 24 FLUO', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190506', 'BLOQUES PIZZINI X24 CLASICO Y PASTE', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190507', 'CINTURON CON HERRAMIENTAS Y CASCO', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190508', 'SET KIRUKI CODIGO 30009', 'Juguetería y regalería', 'Varios'),
  ('190509', 'SOLDADITOS C/ACC EN BOLSA', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190510', 'STENCIL 20X25', 'Arte y manualidades', 'Insumos para manualidades'),
  ('190512', 'STENCIL 10X25', 'Arte y manualidades', 'Insumos para manualidades'),
  ('190513', 'SQUISHY PAN DE MASA MADRE 58GRS', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190514', 'SOGA DE SALTAR CON CONTADOR', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190515', 'VALIJA CON 24 PIEZAS', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190518', 'PUZZLE TOY STORY CHICO', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190519', 'BLOQUES PIZZINI X 48 FLUO', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190520', 'PUZZLE GIGANTE TOYS TORY 40 PIEZAS', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190521', 'BLOQUES PIZZINI X 100 CLASICO', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190522', 'SQUISHY FRESA GRANDE', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190523', 'PUZZLE PRINCESAS X 2', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190524', 'PUZZLE PRINCESAS 105 PIEZAS METAL', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190525', 'PUZZLE PRINCESAS CHICO', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190526', 'SQUISHY BARRA DE MANTECA 13,5 CM', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190527', 'PUZZLE CARS CHICO', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190529', 'BLOQUES PIZZINI X 48 CLASICO Y PAST', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190530', 'GENERALA + NAIPES', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190531', 'JUEGO DE LA OCA INDROP', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190533', 'MUÑECA FLACA EN CAJA', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190534', 'ESPADA CON LUZ Y SONIDO BEN 10', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190535', 'SET DE 4 PINES REXON', 'Juguetería y regalería', 'Stickers y pines'),
  ('190536', 'DINOSAURIO PARA ARMAR GRANDE', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190537', 'PISTOLA LANZA PELOTAS TOYS TORY', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190540', 'PUZZLE 50 PIEZAS CHICO', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('490227', 'MINI JUEGOS TRADICIONALES', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('I', 'LLAVEROS IDENTIFICADOR X 50 UNI', 'Oficina', 'Mostrador y comercio'),
  ('490202', 'CARTAS DE POKER', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('490203', 'CARTAS ESPAÑOLAS X50', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190600', 'PIN UNICORNIO', 'Juguetería y regalería', 'Stickers y pines'),
  ('190601', 'SQUISHY MEDIADUNA 23 GRS', 'Juguetería y regalería', 'Juegos y juguetes'),
  ('190605', 'TAPAS DE ANILLADO A4         (50)', 'Oficina', 'Anillado'),
  ('491100', 'ESPIRALES 12 MM X 50 UNID 90 HOJAS', 'Oficina', 'Anillado'),
  ('491105', 'ESPIRALES 17 MM X 50 UNID 160 HOJAS', 'Oficina', 'Anillado'),
  ('491110', 'ESPIRALES 25 MM X 20 UNID 220 HOJAS', 'Oficina', 'Anillado'),
  ('491115', 'ESPIRALES 29 MM X 20 UNID 280 HOJAS', 'Oficina', 'Anillado'),
  ('491108', 'ESPIRALES 20 MM X 50 UNID 175 HOJAS', 'Oficina', 'Anillado'),
  ('491098', 'ESPIRALES 33 MM X 20 UNID 300 HOJAS', 'Oficina', 'Anillado'),
  ('491107', 'ESPIRALES 14 MM X 50 UNID 125 HOJAS', 'Oficina', 'Anillado'),
  ('490218', 'STIKER REFLEC EMOJI X 3 TAMAÑOS', 'Juguetería y regalería', 'Stickers y pines'),
  ('490209', 'STIKER REXON STICK&GO PUFFY', 'Juguetería y regalería', 'Stickers y pines'),
  ('490208', 'STIKER REXON STICK&GO SILVER', 'Juguetería y regalería', 'Stickers y pines'),
  ('490105', 'VIRUTA DE PAPEL X 100 GRS', 'Arte y manualidades', 'Insumos para manualidades'),
  ('490106', 'LAMINAS MURESCO 70X 100 CM', 'Papeles', 'Papeles de colores'),
  ('241140', 'LIBRO MANDALITAS', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('241142', 'LIBRO DIVERTITE PINTANDO', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('241144', 'LIBRO DIVERSION DIDACTICA', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('241146', 'LIBRO COLECCION NUBE', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('241147', 'LIBRO CAPIBARA BABY', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('241145', 'LIBRO COLECCION PINTA CON', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('491116', 'ESPIRALES 23 MM X 20 UNID 190 HOJAS', 'Oficina', 'Anillado'),
  ('491099', 'ESPIRALES 40 MM X 10 UNID 360 HOJAS', 'Oficina', 'Anillado'),
  ('491111', 'ESPIRALES 45 MM X 10 UNID 430 HOJAS', 'Oficina', 'Anillado'),
  ('491101', 'ESPIRALES 09 MM X 50 UNID 75 HOJAS', 'Oficina', 'Anillado'),
  ('241148', 'LIBRO JUEGO Y APRENDO CHU CU CHU', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('490216', 'LLAVEROS ARGENTINA', 'Juguetería y regalería', 'Regalería'),
  ('241150', 'LIBRO MANDALAS ARTETERAPIA', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('241152', 'LIBRO CREANDO TU PROP MANDALA', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('241154', 'LIBRO COLOREAR PARA RELAJAR', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('241156', 'LIBRO AVENTURAS EN CURSIVA', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('241158', 'LIBRO P/PINTAR A4 INDROP VS MODELOS', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('241160', 'LIBRO CREANDO TU PROPIO', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('241162', 'LIBRO ZODIACO Y ANGELES P/COLOREAR', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('241170', 'LIBRO MANDALAS Y NATURALEZA', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('241159', 'LIBRO COLECCION NUBE NUMEROS Y VOCA', 'Arte y manualidades', 'Libros para colorear y actividades'),
  ('259239', 'SET KIRUKI CODIGO 300006', 'Juguetería y regalería', 'Varios'),
  ('490231', 'PALITO DE HELADO COLOR X 50', 'Arte y manualidades', 'Insumos para manualidades'),
  ('490238', 'MINI LOCKER C/CANDADO KIRUKI', 'Juguetería y regalería', 'Regalería');
-- Icon and accent of the top-level categories (the closed lists of src/catalog/categoryStyle.ts). The admin can change them later.
create temp table cat_style (slug text primary key, icon text not null, accent text not null) on commit drop;
insert into cat_style values
  ('adhesivos-y-cintas', 'sticker', 'pink'),
  ('archivo', 'archive', 'indigo'),
  ('arte-y-manualidades', 'palette', 'aqua'),
  ('carpetas', 'folder', 'purple'),
  ('cuadernos-y-agendas', 'notebook', 'pink'),
  ('escolar', 'backpack', 'yellow'),
  ('escritura', 'pencil', 'sky'),
  ('jugueteria-y-regaleria', 'gift', 'purple'),
  ('libros-comerciales', 'book-text', 'aqua'),
  ('oficina', 'briefcase', 'indigo'),
  ('papeles', 'files', 'yellow');
-- END MAPPING

-- Where each subcategory name lives.
create temp table cat_target on commit drop as
select c.name as category, s.name as subcategory, s.slug
from cat_tree s join cat_tree c on c.slug = s.parent_slug;

-- A name that the tree does not have would silently skip its products: stop instead.
do $$
declare
  v_unknown text;
begin
  select string_agg(distinct x.category || ' > ' || x.subcategory, ', ') into v_unknown
  from (select category, subcategory from cat_map union all select category, subcategory from cat_override) x
  where not exists (select 1 from cat_target g where g.category = x.category and g.subcategory = x.subcategory);
  if v_unknown is not null then
    raise exception 'The mapping uses categories that are not in the tree: %', v_unknown;
  end if;
end;
$$;

\echo
\echo '1. Rubro and subrubro pairs of the products that the mapping does not know: add them to the mapping.'
select p.rubro_code, p.rubro_name, p.subrubro_code, p.subrubro_name,
  count(*) as articles,
  count(*) filter (where p.is_listed) as listed,
  (array_agg(p.name order by p.code))[1:3] as sample_names
from public.products p
where not exists (
  select 1 from cat_map m where m.rubro_code = p.rubro_code and m.subrubro_code = p.subrubro_code
)
group by p.rubro_code, p.rubro_name, p.subrubro_code, p.subrubro_name
order by articles desc;

\echo
\echo '2. Overrides that will be skipped: the code is not in the database, or its name is no longer the expected one.'
select o.code, o.expected_name,
  case when p.id is null then 'code missing' else 'name changed' end as reason,
  p.name as current_name
from cat_override o
left join public.products p on p.code_lower = lower(o.code)
where p.id is null or p.name <> o.expected_name
order by o.code;

\echo
\echo '3. Listed products that will still have no category: they wait for the admin.'
select count(*) as listed_uncategorized_after_apply
from public.products p
where p.is_listed
  and p.category_id is null
  and not exists (
    select 1 from cat_override o where lower(o.code) = p.code_lower and o.expected_name = p.name
  )
  and not exists (
    select 1 from cat_map m where m.rubro_code = p.rubro_code and m.subrubro_code = p.subrubro_code
  );

insert into public.categories (slug, name, position, icon, accent)
select t.slug, t.name, t.position, coalesce(st.icon, 'tag'), coalesce(st.accent, 'sky')
from cat_tree t
left join cat_style st on st.slug = t.slug
where t.parent_slug is null
on conflict (slug) do nothing;

insert into public.categories (parent_id, slug, name, position)
select p.id, t.slug, t.name, t.position
from cat_tree t
join public.categories p on p.slug = t.parent_slug
where t.parent_slug is not null
on conflict (slug) do nothing;

-- A slug that already existed was kept by the inserts above: it must be where the tree puts it, or the products would
-- go to the wrong place.
do $$
declare
  v_clash text;
begin
  select string_agg(t.slug, ', ') into v_clash
  from cat_tree t
  join public.categories c on c.slug = t.slug
  left join public.categories parent on parent.id = c.parent_id
  where parent.slug is distinct from t.parent_slug;
  if v_clash is not null then
    raise exception 'These slugs already exist under another parent: %', v_clash;
  end if;
end;
$$;

create temp table applied (source text, products int) on commit drop;

with done as (
  update public.products p
  set category_id = s.id
  from cat_override o
  join cat_target g on g.category = o.category and g.subcategory = o.subcategory
  join public.categories s on s.slug = g.slug
  where p.code_lower = lower(o.code) and p.name = o.expected_name and p.category_id is null
  returning 1
)
insert into applied select 'override', count(*) from done;

with done as (
  update public.products p
  set category_id = s.id
  from cat_map m
  join cat_target g on g.category = m.category and g.subcategory = m.subcategory
  join public.categories s on s.slug = g.slug
  where p.rubro_code = m.rubro_code and p.subrubro_code = m.subrubro_code and p.category_id is null
  returning 1
)
insert into applied select 'rubro and subrubro', count(*) from done;

insert into applied
select 'listed, still without category', count(*) from public.products where is_listed and category_id is null;

\echo
\echo 'Summary (what this run sets, kept only with apply=true):'
select * from applied;

\if :apply
  \echo 'COMMIT: the changes are kept.'
  commit;
\else
  \echo 'ROLLBACK: dry run, nothing was written. Run it again with -v apply=true to keep the changes.'
  rollback;
\endif
