const ExportExcelButton = {
  props: {
    data: { type: Array, required: true },
    columns: { type: Array, required: true }, // [{key, label}]
    filename: { type: String, default: 'export' },
    label: { type: String, default: 'Excel' },
    icon: { type: String, default: 'file-excel' },
    variant: { type: String, default: 'secondary' }
  },

  methods: {

    handleExport() {

      if (!window.XLSX) {
        console.error('No se encontró la biblioteca XLSX para exportar.');
        return;
      }

      const wsData = [
        this.columns.map(column => column.label),
        ...this.data.map(row =>
          this.columns.map(column => row[column.key] ?? '')
        )
      ];

      const ws = XLSX.utils.aoa_to_sheet(wsData);

      const range = XLSX.utils.decode_range(ws['!ref']);

      const headerStyle = {
        fill: {
          patternType: 'solid',
          fgColor: { rgb: 'FF000000' }
        },
        font: {
          name: 'Arial',
          sz: 10,
          bold: true,
          color: { rgb: 'FFFFFFFF' }
        },
        alignment: {
          horizontal: 'center',
          vertical: 'center',
          wrapText: true
        },
        border: {
          bottom: {
            style: 'thin',
            color: { rgb: 'FF000000' }
          }
        }
      };

      const bodyStyle = {
        font: {
          name: 'Arial',
          sz: 10,
          color: { rgb: 'FF303030' }
        },
        alignment: {
          vertical: 'center',
          wrapText: true
        },
        border: {
          bottom: {
            style: 'thin',
            color: { rgb: 'FFE1E4E8' }
          }
        }
      };

      for (let row = range.s.r; row <= range.e.r; row++) {

        for (let column = range.s.c; column <= range.e.c; column++) {

          const address = XLSX.utils.encode_cell({ r: row, c: column });
          const cell = ws[address];

          if (!cell) {
            continue;
          }

          cell.s = row === 0
            ? headerStyle
            : bodyStyle;

        }

      }

      ws['!cols'] = this.columns.map(column => {

        const values = this.data.map(row =>
          String(row[column.key] ?? '')
        );

        const longestValue = values.reduce(
          (maximum, value) => Math.max(maximum, value.length),
          String(column.label ?? '').length
        );

        return {
          wch: Math.max(14, Math.min(48, longestValue + 2))
        };

      });

      ws['!rows'] = [
        { hpt: 30 },
        ...this.data.map(() => ({ hpt: 24 }))
      ];

      if (ws['!ref']) {
        ws['!autofilter'] = { ref: ws['!ref'] };
      }

      const wb = XLSX.utils.book_new();

      XLSX.utils.book_append_sheet(wb, ws, 'Datos');

      XLSX.writeFile(
        wb,
        `${this.filename}.xlsx`,
        { bookType: 'xlsx', cellStyles: true }
      );

    }

  },

  template: `<app-button :label="label" :icon="icon" :variant="variant" @click="handleExport" />`
};