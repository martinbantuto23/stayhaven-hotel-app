import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import qrcode from 'qrcode-generator';

export function ReservationQR({ value, size = 190 }: { value: string; size?: number }) {
  const matrix = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    const modules: string[] = [];
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (qr.isDark(row, col)) modules.push('M' + (col + 4) + ' ' + (row + 4) + 'h1v1h-1z');
      }
    }
    return { count, path: modules.join('') };
  }, [value]);

  return (
    <View style={{ alignItems: 'center', backgroundColor: '#FFFFFF', padding: 10, borderRadius: 12 }}>
      <Svg width={size} height={size} viewBox={'0 0 ' + (matrix.count + 8) + ' ' + (matrix.count + 8)}>
        <Rect width={matrix.count + 8} height={matrix.count + 8} fill="#FFFFFF" />
        <Path d={matrix.path} fill="#1C1917" />
      </Svg>
    </View>
  );
}
