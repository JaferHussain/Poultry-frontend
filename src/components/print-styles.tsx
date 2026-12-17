/**
 * Print stylesheet for reports: A4 landscape, only #print-area is printed, tables get borders.
 * `grayscale` prints in black and white; `showRateColumn` hides `.rate-column` cells when false.
 */
export function PrintStyles({ showRateColumn, grayscale = false }: { showRateColumn?: boolean; grayscale?: boolean }) {
  const colorAdjust = grayscale ? "economy" : "exact";
  const blackText = grayscale ? "color: black !important;" : "";
  const headerBackground = grayscale ? "#f9fafb" : "#f3f4f6";
  const negativeColor = grayscale ? "black" : "#dc2626";
  const positiveColor = grayscale ? "black" : "#16a34a";
  const hideRateColumn = !showRateColumn ? ".rate-column { display: none !important; }" : "";

  return (
    <style>{`@media print{@page{size:A4 landscape;margin:1cm}*{-webkit-print-color-adjust:${colorAdjust}!important;print-color-adjust:${colorAdjust}!important;${blackText}
          box-shadow: none!important;box-sizing:border-box!important}script,style{display:none!important;visibility:hidden!important}body *{visibility:hidden}#print-area,#print-area *{visibility:visible}#print-area{position:absolute!important;left:0!important;top:0!important;width:100%!important;max-width:100%!important;background:white!important;padding:0!important;margin:0!important;overflow:visible!important}.no-print{display:none!important}table{width:100%!important;max-width:100%!important;border-collapse:collapse!important;page-break-inside:auto;table-layout:auto!important}thead{display:table-header-group!important}tfoot{display:table-footer-group!important}tr{page-break-inside:avoid!important;page-break-after:auto}td,th{border:1px solid#000!important;padding:2px 4px!important;font-size:8.5pt!important;${blackText}
          word-break: break-word!important}th{background-color:${headerBackground}!important;color:black!important;font-weight:bold!important;text-transform:uppercase!important;font-size:8pt!important}.text-red-500,.text-red-600{color:${negativeColor}!important;font-weight:bold!important}.text-green-500,.text-green-600{color:${positiveColor}!important;font-weight:bold!important}.print-break-before{page-break-before:always}.print-break-after{page-break-after:always}.card,.rounded-lg,.border,.shadow-sm,.glass-card,.rounded-md{border:none!important;box-shadow:none!important;background:transparent!important;max-width:100%!important;width:100%!important}.print\\:block{display:block!important}.print\\:hidden{display:none!important}.print\\:table-cell{display:table-cell!important}.overflow-auto,.overflow-x-auto,.overflow-y-auto,.print\\:overflow-visible{overflow:visible!important}${hideRateColumn}
      }`}</style>
  );
}
