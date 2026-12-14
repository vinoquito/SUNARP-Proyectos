const ExportPdfButton = {
  props: {
    data: { type: Array, required: true },
    columns: { type: Array, required: true },
    filename: { type: String, default: 'export' },
    label: { type: String, default: 'PDF' },
    icon: { type: String, default: 'file-pdf' },
    variant: { type: String, default: 'secondary' }
  },

  methods: {

    normalizeColumnKey(value) {

      return String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');

    },

    getColumnWidth(column) {

      const key = this.normalizeColumnKey(column.key);

      const widths = {
        sede: 27,
        codigo: 23,
        version: 18,
        aprobadopor: 33,
        fechadeaprobacion: 30,
        observaciones: 48,
        tipodedocumento: 38,
        tipodedocumentonormativo: 43,
        tipodocumentonormativo: 43
      };

      if (widths[key]) {
        return widths[key];
      }

      const hierarchy = key.match(/^estructuranivel([1-4])$/);

      if (hierarchy) {
        return {
          1: 42,
          2: 34,
          3: 34,
          4: 31
        }[hierarchy[1]];
      }

      return 30;

    },

    handleExport() {

      if (!window.jspdf?.jsPDF) {
        console.error('No se encontró la biblioteca jsPDF para exportar.');
        return;
      }

      if (!window.jspdf.jsPDF.API.autoTable) {
        console.error('No se encontró el complemento AutoTable para exportar.');
        return;
      }

      const { jsPDF } = window.jspdf;

      // Los listados extensos usan A3 horizontal para evitar columnas comprimidas.
      const format = this.columns.length > 7 ? 'a3' : 'a4';

      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format,
        compress: true
      });

      const columnStyles = {};

      this.columns.forEach((column, index) => {
        columnStyles[index] = {
          cellWidth: this.getColumnWidth(column)
        };
      });

      doc.setProperties({
        title: this.filename,
        subject: 'Exportación de datos'
      });

      doc.autoTable({

        head: [
          this.columns.map(column => column.label)
        ],

        body: this.data.map(row =>
          this.columns.map(column => row[column.key] ?? '')
        ),

        startY: 12,

        margin: {
          top: 12,
          right: 12,
          bottom: 14,
          left: 12
        },

        tableWidth: 'auto',

        theme: 'grid',

        styles: {
          font: 'helvetica',
          fontSize: 8,
          cellPadding: {
            top: 2.2,
            right: 2.2,
            bottom: 2.2,
            left: 2.2
          },
          overflow: 'linebreak',
          valign: 'middle',
          textColor: [55, 65, 81],
          lineColor: [220, 224, 228],
          lineWidth: 0.15
        },

        headStyles: {
          fillColor: [0, 0, 0],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 8,
          halign: 'center',
          valign: 'middle',
          lineColor: [0, 0, 0],
          lineWidth: 0.15
        },

        bodyStyles: {
          fillColor: [255, 255, 255]
        },

        alternateRowStyles: {
          fillColor: [243, 244, 246]
        },

        columnStyles,

        showHead: 'everyPage'

      });

      doc.save(`${this.filename}.pdf`);

    }

  },

  template: `<app-button :label="label" :icon="icon" :variant="variant" @click="handleExport" />`
};