const paginas = {
    sprl: {
        titulo: "Servicios de Publicidad Registral",
        colorHeader: "var(--color-turquesa)",
        icono: "",
        iconoAlt: "Servicios de Publicidad Registral",

        columnaIzquierda: `
      <div class="row">
        <h2>¿Qué es el Servicio de Publicidad Registral?</h2>

        <p>La publicidad registral permite que cualquier persona natural o jurídica, así como las entidades públicas, consulte la información contenida en los registros públicos que gestiona la Superintendencia Nacional de los Registros Públicos (Sunarp), sin necesidad de indicar el motivo de la consulta. No obstante, el acceso a determinada información puede estar restringido cuando se trate de datos protegidos por el derecho a la intimidad, conforme a la normativa vigente.</p>

        <p>Entre los datos más importantes que aporta la publicidad registral figuran la identidad de un propietario, las características de un bien (casa, terreno, vehículo, embarcación, entre otros), su antigüedad o a quiénes dirigir posibles obligaciones o deudas. Esta información puede ser entregada al interesado o solicitante mediante una copia simple o certificada, según su necesidad.</p>

        <p>Para realizar el trámite, deberá ingresar a nuestro Servicio de Publicidad Registral en Línea (SPRL) y seguir los pasos que indicará el sistema. Una vez terminado el proceso, y aprobada su solicitud, recibirá la documentación solicitada en su correo electrónico.</p>

        <p>Asimismo, el usuario puede consultar de manera gratuita el estado de su solicitud y descargar directamente la publicidad simple o certificada desde una computadora o teléfono móvil, a través del Servicio de Publicidad Registral en Línea (SPRL), accediendo a la plataforma Síguelo Plus las 24 horas del día, los 365 días del año. Este servicio estará disponible, salvo en los casos de mantenimiento programado, los cuales serán informados oportunamente en la Sede Digital de Sunarp o en sus redes sociales oficiales.</p>
      </div>

      <ul class="pagina-enlaces">
        <li>
            <a href="https://sprl.sunarp.gob.pe/sprl/terminos-condiciones" target="_blank">
            Términos y Condiciones.
            </a>
        </li>

        <li>
            <a href="https://www.sunarp.gob.pe/seccion/servicios/instructivos/SPRL_Manual_Usuario_Certificados_Con_Firma_Electronica.pdf"
            target="_blank">
            Instructivo de uso de certificado con firma electrónica.
            </a>
        </li>
      </ul>
    `,

        columnaDerecha: `
      <div class="row mt-3 mb-3 texto-enlaces-contenido">
        <a href="https://www.gob.pe/institucion/sunarp/informes-publicaciones/1200818-cartilla-de-servicios-de-publicidad-en-linea-sprl"
          class="d-flex align-items-center my-2 my-lg-0 me-lg-auto text-dark text-decoration-none"
          target="_blank">
          <img src="img/ui/descarga-cartilla-informativa-sunarp.png" alt="" width="32" height="35" class="me-2">
          Descarga aquí la cartilla informativa con todos los servicios de publicidad en línea.
        </a>
      </div>

      <div class="row mt-3 mb-3 text-center">

        <div class="col-md-4">
          <a href="https://cdn.www.gob.pe/uploads/document/file/8093515/1952731-infografia-del-servicio-de-publicidad-registral-en-linea-sprl-informacion-general-sunarp.pdf?v=1770235515"
            target="_blank">
            <img src="img/ui/informacion-general-sunarp.png" width="65" height="65" alt="">
          </a>
          <br>
          <a href="https://cdn.www.gob.pe/uploads/document/file/8093515/1952731-infografia-del-servicio-de-publicidad-registral-en-linea-sprl-informacion-general-sunarp.pdf?v=1770235515"
            class="nav-link" target="_blank">
            <strong>Información general</strong>
          </a>
        </div>

        <div class="col-md-4">
          <a href="https://cdn.www.gob.pe/uploads/document/file/1951583/1952731-infografia-del-del-servicio-de-publicidad-registral-en-linea-sprl-pasos-para-acceder-a-sus-servicios-sunarp.pdf?v=1770250012"
            target="_blank">
            <img src="img/ui/infografia-pasos-seguir-sunarp.png" width="65" height="65" alt="">
          </a>
          <br>
          <a href="https://cdn.www.gob.pe/uploads/document/file/1951583/1952731-infografia-del-del-servicio-de-publicidad-registral-en-linea-sprl-pasos-para-acceder-a-sus-servicios-sunarp.pdf?v=1770250012"
            class="nav-link" target="_blank">
            <strong>Pasos a seguir</strong>
          </a>
        </div>

        <div class="col-md-4">
          <a href="https://sprl.sunarp.gob.pe/" target="_blank">
            <img src="img/ui/sprl.png" width="65" height="65" alt="">
          </a>
          <br>
          <a href="https://sprl.sunarp.gob.pe/" class="nav-link" target="_blank">
            <strong>Iniciar trámite de publicidad</strong>
          </a>
        </div>

      </div>
    `
    },
    sid: {
        titulo: "Servicios de Inscripción Registral",
        colorHeader: "var(--color-sid)",
        icono: "",
        iconoAlt: "Servicios de Inscripción Registral",

        columnaIzquierda: `
      <div class="row">
        <h2>¿Qué es el Servicio de Inscripción Registral?</h2>

        <p>Es un procedimiento mediante el cual un acto o contrato que consta en un documento, emitido por un servidor público o un notario, es evaluado por un registrador público para verificar que cumple con la normativa vigente y pueda ser inscrito en los registros públicos.</p>

        <p>Luego de la verificación, el acto o contrato recibe un número de expediente denominado Título, el cual puede ser consultado por el público a través de los canales oficiales correspondientes.</p>

        <p>Para tramitar la inscripción de un acto o contrato, los notarios, ciudadanos, servidores públicos e importadores o concesionarios de vehículos de todo el país pueden acceder al <strong>Sistema de Intermediación Digital SID Sunarp</strong>, que permite realizar el procedimiento mediante la presentación electrónica de documentos con firma digital.</p>

        <p>Mediante Resolución N.º 001-2022-SUNARP/SN, la Sunarp autorizó la presentación electrónica de determinados actos vinculados a los registros de Predios, Propiedad Vehicular y Personas Jurídicas, siempre que la documentación de sustento se encuentre en títulos archivados existentes en la Sunarp.</p>
      </div>
    `,

        columnaDerecha: `
      <div class="row mt-3 mb-3 text-center">

        <div class="col-md-4">
          <a href="https://cdn.www.gob.pe/uploads/document/file/9266171/1952732-sistema-de-intermediacion-digital-informacion-general-2.pdf?v=1767967313"
            target="_blank">
            <img src="img/ui/informacion-general-sunarp.png" width="65" height="65" alt="">
          </a>
          <br>
          <a href="https://cdn.www.gob.pe/uploads/document/file/9266171/1952732-sistema-de-intermediacion-digital-informacion-general-2.pdf?v=1767967313"
            class="nav-link" target="_blank">
            <strong>Información general</strong>
          </a>
        </div>

        <div class="col-md-4">
          <a href="https://cdn.www.gob.pe/uploads/document/file/9266172/1952732-sistema-de-intermediacion-digital-pasos-para-iniciar-tramites.pdf?v=1767967313"
            target="_blank">
            <img src="img/ui/infografia-pasos-seguir-sunarp.png" width="65" height="65" alt="">
          </a>
          <br>
          <a href="https://cdn.www.gob.pe/uploads/document/file/9266172/1952732-sistema-de-intermediacion-digital-pasos-para-iniciar-tramites.pdf?v=1767967313"
            class="nav-link" target="_blank">
            <strong>Pasos a seguir</strong>
          </a>
        </div>

        <div class="col-md-4">
          <a href="https://sidciudadano.sunarp.gob.pe/" target="_blank">
            <img src="img/ui/sid.png" width="115" alt="">
          </a>
          <br>
          <a href="https://sidciudadano.sunarp.gob.pe/" class="nav-link" target="_blank">
            <strong>Iniciar trámite de inscripción</strong>
          </a>
        </div>

      </div>

      <div class="row mt-3 mb-3">
        <p>
          <strong>IMPORTANTE:</strong> Mediante Resolución N.º 169-2023-SUNARP/SN,
          a partir del 2 de noviembre de 2023 se amplió la obligatoriedad de la
          presentación electrónica, a través del SID Sunarp, de partes y solicitudes
          notariales para todos los registros jurídicos a cargo de la Sunarp, salvo
          las excepciones previstas en la misma norma.
        </p>
      </div>
    `
    },
    personasNaturales: {
        titulo: "Registro de Personas Naturales",
        colorHeader: "var(--color-turquesa)",
        icono: "",
        iconoAlt: "Registro de Personas Naturales",

        columnaIzquierda: `
      <div class="row">
        <h2>¿Qué es el Registro de Personas Naturales?</h2>

        <p>Es uno de los cuatro registros que administra la Superintendencia Nacional de los Registros Públicos (Sunarp) del Ministerio de Justicia y Derechos Humanos.</p>

        <p>Comprende <strong>la inscripción de actos y contratos referidos a los ciudadanos</strong>, en su condición de personas naturales.</p>

        <p>Se subdivide en los siguientes registros:</p>
      </div>
        <ul class="pagina-enlaces">
          <li>Registro personal.</li>
          <li>Registro de mandatos y poderes.</li>
          <li>Registro de testamentos.</li>
          <li>Registro de sucesiones intestadas.</li>
        </ul>
      <div class="row">
        <p><strong>Más información</strong></p>
      </div>
        <ul class="pagina-enlaces">
          <li>
            <a href="servicios-de-publicidad-registral-sprl.html">
              Sobre nuestro Servicio de Publicidad Registral en Línea (SPRL)
            </a>
          </li>
          <li>
            <a href="servicios-de-inscripcion-registral-sid.html">
              Sobre nuestro Sistema de Intermediación Digital (SID – Sunarp)
            </a>
          </li>
        </ul>
    `,

        columnaDerecha: `
      <div class="row mt-3 mb-3 texto-enlaces-contenido">
        <a href="https://www.gob.pe/institucion/sunarp/informes-publicaciones/1200818-cartilla-de-servicios-de-publicidad-en-linea-sprl"
          class="d-flex align-items-center my-2 my-lg-0 me-lg-auto text-dark text-decoration-none"
          target="_blank">
          <img src="img/ui/descarga-cartilla-informativa-sunarp.png"
            alt=""
            width="32"
            height="35"
            class="me-2">
          Descarga aquí la cartilla informativa de publicidad en el Registro de Personas Naturales.
        </a>
      </div>

      <div class="row mt-3 mb-3 text-center">

        <div class="col-md-4">
          <a href="https://www.gob.pe/institucion/sunarp/informes-publicaciones/1953100-nuestros-registros-sunarp"
            target="_blank">
            <img src="img/ui/informacion-general-sunarp.png"
              width="65"
              height="65"
              alt="">
          </a>
          <br>
          <a href="https://www.gob.pe/institucion/sunarp/informes-publicaciones/1953100-nuestros-registros-sunarp"
            class="nav-link"
            target="_blank">
            <strong>Información general</strong>
          </a>
        </div>

        <div class="col-md-4">
          <a href="https://sprl.sunarp.gob.pe/" target="_blank">
            <img src="img/ui/sprl.png"
              width="65"
              height="65"
              alt="">
          </a>
          <br>
          <a href="https://sprl.sunarp.gob.pe/"
            class="nav-link"
            target="_blank">
            <strong>Iniciar trámite de publicidad</strong>
          </a>
        </div>

        <div class="col-md-4">
          <a href="https://www.sunarp.gob.pe/w-sid/index.html"
            target="_blank">
            <img src="img/ui/sid.png"
              width="100"
              height="65"
              alt="">
          </a>
          <br>
          <a href="https://www.sunarp.gob.pe/w-sid/index.html"
            class="nav-link"
            target="_blank">
            <strong>Iniciar trámite de inscripción</strong>
          </a>
        </div>

      </div>
    `
    },
    personasJuridicas: {
        titulo: "Registro de Personas Jurídicas",
        colorHeader: "var(--color-sigm)",
        icono: "",
        iconoAlt: "Registro de Personas Jurídicas",

        columnaIzquierda: `
        <div class="row">
        <h2>¿Qué es el Registro de Personas Jurídicas?</h2>

            <p>Es uno de los cuatro registros que administra la Superintendencia Nacional de los Registros Públicos (Sunarp) del Ministerio de Justicia y Derechos Humanos.</p>

            <p>Se organiza en función de cada ente societario o no societario. En ese sentido, comprende <strong>la inscripción de la constitución de la organización, su estatuto, modificación del estatuto o extinción, así como el desenvolvimiento de sus órganos directivos, entre otros</strong>. Con la primera inscripción, la organización adquiere personalidad jurídica, y surge la persona jurídica como centro de imputación de derechos y obligaciones.</p>

            <p><strong>Más información</strong></p>
        </div>

        <ul class="pagina-enlaces">
            <li>
            <a href="servicios-de-publicidad-registral-sprl.html">
                Sobre nuestro Servicio de Publicidad Registral en Línea (SPRL)
            </a>
            </li>
            <li>
            <a href="servicios-de-inscripcion-registral-sid.html">
                Sobre nuestro Sistema de Intermediación Digital (SID – Sunarp)
            </a>
            </li>
        </ul>
    `,

        columnaDerecha: `
        <div class="row mt-3 mb-3 texto-enlaces-contenido">
            <a href="https://www.gob.pe/institucion/sunarp/informes-publicaciones/1200818-cartilla-de-servicios-de-publicidad-en-linea-sprl"
            class="d-flex align-items-center my-2 my-lg-0 me-lg-auto text-dark text-decoration-none"
            target="_blank">
            <img src="img/ui/descarga-cartilla-informativa-sunarp.png"
                alt=""
                width="32"
                height="35"
                class="me-2">
            Descarga aquí la cartilla informativa de publicidad en el Registro de Personas Jurídicas.
            </a>
        </div>

        <div class="row mt-3 mb-3 text-center">

            <div class="col-md-4">
            <a href="https://www.gob.pe/institucion/sunarp/informes-publicaciones/1953100-nuestros-registros-sunarp"
                target="_blank">
                <img src="img/ui/informacion-general-sunarp.png"
                alt=""
                width="65"
                height="65">
            </a>
            <br>
            <a href="https://www.gob.pe/institucion/sunarp/informes-publicaciones/1953100-nuestros-registros-sunarp"
                class="nav-link"
                target="_blank">
                <strong>Información general</strong>
            </a>
            </div>

            <div class="col-md-4">
            <a href="https://sprl.sunarp.gob.pe/" target="_blank">
                <img src="img/ui/sprl.png"
                alt=""
                width="65"
                height="65">
            </a>
            <br>
            <a href="https://sprl.sunarp.gob.pe/"
                class="nav-link"
                target="_blank">
                <strong>Iniciar trámite de publicidad</strong>
            </a>
            </div>

            <div class="col-md-4">
            <a href="https://www.sunarp.gob.pe/w-sid/index.html"
                target="_blank">
                <img src="img/ui/sid.png"
                alt=""
                width="100"
                height="65">
            </a>
            <br>
            <a href="https://www.sunarp.gob.pe/w-sid/index.html"
                class="nav-link"
                target="_blank">
                <strong>Iniciar trámite de inscripción</strong>
            </a>
            </div>

        </div>
    `
    },
    bienesMuebles: {
        titulo: "Registro de Bienes Muebles",
        colorHeader: "var(--color-sprl)",
        icono: "",
        iconoAlt: "Registro de Bienes Muebles",

        columnaIzquierda: `
      <div class="row">
        <h2>¿Qué es el Registro de Bienes Muebles?</h2>

        <p>Es uno de los cuatro registros que administra la Superintendencia Nacional de los Registros Públicos (Sunarp) del Ministerio de Justicia y Derechos Humanos.</p>

        <p>Comprende <strong>las inscripciones de los actos y contratos sobre bienes muebles registrables</strong>, siempre que reúnan tres características: que sean tangibles, es decir, que se pueden ver y tocar; que se pueden trasladar de un lugar a otro; y que, en su traslado, no pierdan su integridad o funcionalidad.</p>

        <p>El Registro de Bienes Muebles se subdivide en:</p>
      </div>

      <ul class="pagina-enlaces">
        <li>Registro de propiedad vehicular.</li>
        <li>Registro mobiliario de contratos.</li>
        <li>Registro de naves y aeronaves.</li>
      </ul>

      <div class="row">
        <p><strong>Más información</strong></p>
      </div>

      <ul class="pagina-enlaces">
        <li>
          <a href="servicios-de-publicidad-registral-sprl.html">
            Sobre nuestro Servicio de Publicidad Registral en Línea (SPRL)
          </a>
        </li>
        <li>
          <a href="servicios-de-inscripcion-registral-sid.html">
            Sobre nuestro Sistema de Intermediación Digital (SID – Sunarp)
          </a>
        </li>
      </ul>
    `,

        columnaDerecha: `
      <div class="row mt-3 mb-3 texto-enlaces-contenido">
        <a href="https://www.gob.pe/institucion/sunarp/informes-publicaciones/1200818-cartilla-de-servicios-de-publicidad-en-linea-sprl"
          class="d-flex align-items-center my-2 my-lg-0 me-lg-auto text-dark text-decoration-none"
          target="_blank">
          <img src="img/ui/descarga-cartilla-informativa-sunarp.png"
            alt=""
            width="32"
            height="35"
            class="me-2">
          Descarga aquí la cartilla informativa de publicidad en el Registro de Bienes Muebles.
        </a>
      </div>

      <div class="row mt-3 mb-3 text-center">

        <div class="col-md-4">
          <a href="https://www.gob.pe/institucion/sunarp/informes-publicaciones/1953100-nuestros-registros-sunarp"
            target="_blank">
            <img src="img/ui/informacion-general-sunarp.png"
              alt=""
              width="65"
              height="65">
          </a>
          <br>
          <a href="https://www.gob.pe/institucion/sunarp/informes-publicaciones/1953100-nuestros-registros-sunarp"
            class="nav-link"
            target="_blank">
            <strong>Información general</strong>
          </a>
        </div>

        <div class="col-md-4">
          <a href="https://sprl.sunarp.gob.pe/" target="_blank">
            <img src="img/ui/sprl.png"
              alt=""
              width="65"
              height="65">
          </a>
          <br>
          <a href="https://sprl.sunarp.gob.pe/"
            class="nav-link"
            target="_blank">
            <strong>Iniciar trámite de publicidad</strong>
          </a>
        </div>

        <div class="col-md-4">
          <a href="https://www.sunarp.gob.pe/w-sid/index.html"
            target="_blank">
            <img src="img/ui/sid.png"
              alt=""
              width="100"
              height="65">
          </a>
          <br>
          <a href="https://www.sunarp.gob.pe/w-sid/index.html"
            class="nav-link"
            target="_blank">
            <strong>Iniciar trámite de inscripción</strong>
          </a>
        </div>

      </div>
    `
    },
    propiedadesInmuebles: {
        titulo: "Registro de Propiedad Inmueble",
        colorHeader: "var(--color-sid)",
        icono: "",
        iconoAlt: "Registro de Propiedad Inmueble",

        columnaIzquierda: `
      <div class="row">
        <h2>¿Qué es el Registro de Propiedad Inmueble?</h2>

        <p>Es uno de los cuatro registros que administra la Superintendencia Nacional de los Registros Públicos (Sunarp) del Ministerio de Justicia y Derechos Humanos.</p>

        <p>Comprende <strong>las inscripciones de todos los actos y contratos relacionados a bienes inmuebles registrables</strong>, como tierras, casas, edificios, departamentos, fábricas, entre otros.</p>

        <p>Se subdivide en los siguientes registros:</p>
      </div>

      <ul class="pagina-enlaces">
        <li>Registro de predios.</li>
        <li>Registro de concesiones para la explotación de servicios públicos.</li>
        <li>Registro de derechos mineros.</li>
        <li>Registro de áreas naturales protegidas.</li>
        <li>Registro de naves y embarcaciones.</li>
      </ul>

      <div class="row">
        <p><strong>Más información</strong></p>
      </div>

      <ul class="pagina-enlaces">
        <li>
          <a href="servicios-de-publicidad-registral-sprl.html">
            Sobre nuestro Servicio de Publicidad Registral en Línea (SPRL)
          </a>
        </li>
        <li>
          <a href="servicios-de-inscripcion-registral-sid.html">
            Sobre nuestro Sistema de Intermediación Digital (SID – Sunarp)
          </a>
        </li>
      </ul>
    `,

        columnaDerecha: `
      <div class="row mt-3 mb-3 texto-enlaces-contenido">
        <a href="https://www.gob.pe/institucion/sunarp/informes-publicaciones/1200818-cartilla-de-servicios-de-publicidad-en-linea-sprl"
          class="d-flex align-items-center my-2 my-lg-0 me-lg-auto text-dark text-decoration-none"
          target="_blank">
          <img src="img/ui/descarga-cartilla-informativa-sunarp.png"
            alt=""
            width="32"
            height="35"
            class="me-2">
          Descarga aquí la cartilla informativa de publicidad en el Registro de Propiedad Inmueble.
        </a>
      </div>

      <div class="row mt-3 mb-3 text-center">

        <div class="col-md-4">
          <a href="https://www.gob.pe/institucion/sunarp/informes-publicaciones/1953100-nuestros-registros-sunarp"
            target="_blank">
            <img src="img/ui/informacion-general-sunarp.png"
              alt=""
              width="65"
              height="65">
          </a>
          <br>
          <a href="https://www.gob.pe/institucion/sunarp/informes-publicaciones/1953100-nuestros-registros-sunarp"
            class="nav-link"
            target="_blank">
            <strong>Información general</strong>
          </a>
        </div>

        <div class="col-md-4">
          <a href="https://sprl.sunarp.gob.pe/" target="_blank">
            <img src="img/ui/sprl.png"
              alt=""
              width="65"
              height="65">
          </a>
          <br>
          <a href="https://sprl.sunarp.gob.pe/"
            class="nav-link"
            target="_blank">
            <strong>Iniciar trámite de publicidad</strong>
          </a>
        </div>

        <div class="col-md-4">
          <a href="https://www.sunarp.gob.pe/w-sid/index.html"
            target="_blank">
            <img src="img/ui/sid.png"
              alt=""
              width="100"
              height="65">
          </a>
          <br>
          <a href="https://www.sunarp.gob.pe/w-sid/index.html"
            class="nav-link"
            target="_blank">
            <strong>Iniciar trámite de inscripción</strong>
          </a>
        </div>

      </div>
    `
    },
    consultaVerificadores: {
        titulo: "Consulta de verificadores",
        headerSimple: true,
        icono: "img/paginas-internas/servicio-consulta-verificadores.png",
        iconoAlt: "Consulta de verificadores",
        iconoWidth: 96,
        iconoHeight: 96,

        columnaIzquierda: `
      <div class="row">
        <p>Este módulo permite el acceso al Índice de Verificadores del Registro de Predios de forma eficaz y eficiente, a través de los siguientes servicios:</p>
      </div>

      <ul class="pagina-enlaces">
        <li>
          <strong>Consulta de Verificadores Inscritos en la Sunarp:</strong>
          donde se encontrará información referencial y gratuita de los verificadores registrados en las zonas registrales mostrando el nombre y apellido, zona registral, distrito, estado, tipo de verificador y profesión.
        </li>

        <li>
          <strong>Índice Nacional de Verificadores:</strong>
          donde se podrán realizar consultas referenciales y gratuitas a través del nombre del verificador, brindando como resultado la(s) zona(s) registral(es) donde se encuentra inscrito, el estado activo del verificador, el tipo de verificador, profesión o especialidad -en el caso de ingenieros-, y teléfono.
        </li>
      </ul>
    `,

        columnaDerecha: `
      <div class="row text-center">

        <div class="col-md-6">
          <a href="https://www.sunarp.gob.pe/ConsultaVerificadores/ConsultaVerificadores"
            target="_blank">
            <img src="img/paginas-internas/servicio-consulta-verificadores.png"
              width="95"
              height="95"
              alt="">
          </a>

          <br>

          <a href="https://www.sunarp.gob.pe/ConsultaVerificadores/ConsultaVerificadores"
            class="nav-link"
            target="_blank">
            <strong>Consulta de Verificadores Inscritos en la SUNARP</strong>
          </a>
        </div>

        <div class="col-md-6">
          <a href="https://www.sunarp.gob.pe/ConsultaVerificadores/IndiceVerificadores"
            target="_blank">
            <img src="img/paginas-internas/indice-nacional-verificadores.png"
              width="95"
              height="95"
              alt="">
          </a>

          <br>

          <a href="https://www.sunarp.gob.pe/ConsultaVerificadores/IndiceVerificadores"
            class="nav-link"
            target="_blank">
            <strong>Índice Nacional de Verificadores</strong>
          </a>
        </div>

      </div>
    `
    },
    consultaMunicipalidadesGobiernosRegionales: {
        titulo: "Consulta registral para Municipalidades y Gobiernos Regionales",
        headerSimple: true,
        icono: "img/paginas-internas/servicio-consulta-registral-municipalidades-gobiernos-regionales.png",
        iconoAlt: "Consulta registral para Municipalidades y Gobiernos Regionales",
        iconoWidth: 96,
        iconoHeight: 96,

        columnaIzquierda: `
      <div class="row">
        <p>
          Las Municipalidades y Gobiernos Regionales podrán tener acceso a los
          citados servicios que administra la Sunarp mediante la correspondiente
          suscripción del Convenio de Adhesión de Cooperación Interinstitucional.
        </p>
      </div>

      <ul class="pagina-enlaces">
        <li>
          El servicio <strong>“Consulta Registral para Municipalidades”</strong>
          permite tener acceso gratuito al Servicio de Publicidad Registral en
          Línea-SPRL, para realizar las consultas en los registros de Predios,
          Personas Jurídicas y Personas Naturales, así como el acceso gratuito
          al servicio de consultas web del Ex Registro Predial Urbano-Ex RPU.
        </li>

        <li>
          El servicio <strong>“Consulta Registral para Gobiernos Regionales”</strong>
          permite el acceso gratuito al Servicio de Publicidad Registral en
          Línea-SPRL, para realizar las consultas en el Registro de Predios.
        </li>
      </ul>
    `,

        columnaDerecha: `
      <div class="row text-center">

        <div class="col-md-6">
          <a href="https://enlinea.sunarp.gob.pe/sunarpweb/pages/acceso/ingreso.faces"
            target="_blank">
            <img src="img/ui/sprl.png"
              width="95"
              height="95"
              alt="">
          </a>

          <br>

          <a href="https://enlinea.sunarp.gob.pe/sunarpweb/pages/acceso/ingreso.faces"
            class="nav-link"
            target="_blank">
            <strong>Servicio de Publicidad Registral en Línea</strong>
          </a>
        </div>

        <div class="col-md-6">
          <a href="http://www.rpu.sunarp.gob.pe/paginas/consultas.htm"
            target="_blank">
            <img src="img/paginas-internas/ex-registro-predial-urbano.png"
              width="95"
              height="95"
              alt="">
          </a>

          <br>

          <a href="http://www.rpu.sunarp.gob.pe/paginas/consultas.htm"
            class="nav-link"
            target="_blank">
            <strong>Ex Registro Predial Urbano (Ex RPU)</strong>
          </a>
        </div>

      </div>
    `
    },
    tive: {
        titulo: "Tarjeta de Identificación Vehicular Electrónica",
        headerSimple: true,
        icono: "img/paginas-internas/servicio-tive.png",
        iconoAlt: "Tarjeta de Identificación Vehicular Electrónica",
        iconoWidth: 90,
        iconoHeight: 90,

        columnaIzquierda: `
      <div class="row">
        <p>
          Escoge la opción de <strong>descarga</strong> de acuerdo al trámite realizado.
        </p>

        <p>
          También puedes <strong>recuperar el código de verificación</strong> para su descarga.
        </p>
      </div>

      <div class="tive-opcion">
        <img src="img/paginas-internas/icono-contrasena-tive.png" alt="" class="tive-opcion-icono">

        <p>
          Recupera el código de verificación para descargar tu Tarjeta de Identificación
          Vehicular Electrónica “TIVe” generada por un trámite de inscripción o publicidad registral.
        </p>

        <a href="https://www2.sunarp.gob.pe/recuperar-codigo-verificacion-tive"
          target="_blank">
          Clic aquí
        </a>
      </div>

      <div class="tive-opcion">
        <img src="img/paginas-internas/icono-siguelo-tive.png" alt="" class="tive-opcion-icono">

        <p>
          Descarga tu TIVe, a través de la plataforma Síguelo Plus, si realizaste alguno de estos trámites:
          inmatriculación, compraventa, cambio de características, duplicado o cambio voluntario de tarjeta
          de identificación vehicular.
        </p>

        <a href="https://siguelo.sunarp.gob.pe/siguelo/?ref=webprtl"
          target="_blank">
          Clic aquí
        </a>
      </div>
    `,

        columnaDerecha: `
      <div class="tive-opcion">
        <img src="img/paginas-internas/icono-descarg-tive.png" alt="" class="tive-opcion-icono">

        <p>
          Descarga tu TIVe si realizaste los trámites de duplicado o de cambio voluntario.
        </p>

        <a href="https://enlinea.sunarp.gob.pe/sunarpweb/pages/publicidadSimple/solicitud/busquedaEstadoSolicitud.faces"
          target="_blank">
          Clic aquí
        </a>
      </div>

      <div class="tive-opcion">
        <img src="img/paginas-internas/icono-tivative-descarga.png" alt="" class="tive-opcion-icono">

        <p>
          Descarga tu TIVe si realizaste el cambio de la tarjeta vehicular física por la virtual
          “TIVe” a través del servicio gratuito TIVATIVE.
        </p>

        <a href="https://tivative.sunarp.gob.pe/tivative/inicio/recupera-tu-tivative"
          target="_blank">
          Clic aquí
        </a>
      </div>
    `
    },
};

function renderPaginaInterna(contenido) {
    const headerSimple = contenido.headerSimple === true;

    return `
    <div class="container">
      <div class="pagina-interna card mt-4 mb-3">

        <div
          class="pagina-interna-header ${headerSimple ? "pagina-interna-header-simple" : ""}"
          ${!headerSimple ? `style="--pagina-header-bg: ${contenido.colorHeader || "var(--color-azul)"};"` : ""}
        >
          ${contenido.icono
            ? `<img
                  src="${contenido.icono}"
                  alt="${contenido.iconoAlt || ""}"
                  ${contenido.iconoWidth ? `width="${contenido.iconoWidth}"` : ""}
                  ${contenido.iconoHeight ? `height="${contenido.iconoHeight}"` : ""}
                >`
            : ""
        }

          <h1>${contenido.titulo}</h1>
        </div>

        <div class="pagina-interna-body">
          <div class="row">
            <div class="col-md-6">
              ${contenido.columnaIzquierda || ""}
            </div>

            <div class="col-md-6">
              ${contenido.columnaDerecha || ""}
            </div>
          </div>
        </div>

      </div>
    </div>
  `;
}

// function renderPaginaInterna(contenido) {
//     return `
//     <div class="container">
//       <div class="pagina-interna card mt-4 mb-3">

//         <div
//           class="pagina-interna-header"
//           style="--pagina-header-bg: ${contenido.colorHeader || "var(--color-azul)"};"
//         >
//           ${contenido.icono
//             ? `<img src="${contenido.icono}" alt="${contenido.iconoAlt || ""}">`
//             : ""
//         }

//           <h1>${contenido.titulo}</h1>
//         </div>

//         <div class="pagina-interna-body">
//           <div class="row">
//             <div class="col-md-6">
//               ${contenido.columnaIzquierda || ""}
//             </div>

//             <div class="col-md-6">
//               ${contenido.columnaDerecha || ""}
//             </div>
//           </div>
//         </div>

//       </div>
//     </div>
//   `;
// }


const pagina = paginas[window.paginaActual];

if (pagina) {
    document.getElementById("contenido-pagina").innerHTML =
        renderPaginaInterna(pagina);
}