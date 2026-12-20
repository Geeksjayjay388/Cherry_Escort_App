import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

interface CherryDoodleBackdropProps {
  variant?: 'chat' | 'call';
}

const TILE_SIZE = 260;
const COLS = 3;
const ROWS = 6;

export const CherryDoodleBackdrop = React.memo(function CherryDoodleBackdrop({
  variant = 'chat',
}: CherryDoodleBackdropProps) {
  const isCall = variant === 'call';
  const strokeColor = isCall ? '#FFB3CA' : '#9A3B60';
  const strokeOpacity = isCall ? 0.115 : 0.205;

  return (
    <View style={[styles.container, !isCall && styles.chatBg]} pointerEvents="none">
      <Svg
        width={TILE_SIZE * COLS}
        height={TILE_SIZE * ROWS}
        viewBox={`0 0 ${TILE_SIZE * COLS} ${TILE_SIZE * ROWS}`}
      >
        {Array.from({ length: ROWS }).map((_, r) =>
          Array.from({ length: COLS }).map((__, c) => (
            <G
              key={`${r}-${c}`}
              transform={`translate(${c * TILE_SIZE}, ${r * TILE_SIZE})`}
              fill="none"
              stroke={strokeColor}
              strokeWidth={1.35}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={strokeOpacity}
            >
              {/* Cherries */}
              <Circle cx={28} cy={38} r={8} />
              <Circle cx={44} cy={42} r={8} />
              <Path d="M30 30c4-11 10-16 18-17M42 34c-1-9 2-15 6-21M48 13c5-2 10 0 11 4-4 3-9 2-11-4z" />

              {/* Heart */}
              <Path d="M118 32c-4-6-13-5-15 2-2 8 8 15 15 20 7-5 17-12 15-20-2-7-11-8-15-2z" />

              {/* Chat Speech Bubble */}
              <Path d="M188 22h28a8 8 0 0 1 8 8v12a8 8 0 0 1-8 8h-16l-8 7v-7h-4a8 8 0 0 1-8-8V30a8 8 0 0 1 8-8z" />
              <Circle cx={196} cy={36} r={1.3} fill={strokeColor} />
              <Circle cx={203} cy={36} r={1.3} fill={strokeColor} />
              <Circle cx={210} cy={36} r={1.3} fill={strokeColor} />

              {/* Crescent Moon */}
              <Path d="M56 106a14 14 0 1 0 14 14 11 11 0 0 1-14-14z" />

              {/* Camera */}
              <Rect x={110} y={92} width={30} height={22} rx={5} />
              <Path d="M118 92l3-5h8l3 5" />
              <Circle cx={125} cy={103} r={5} />

              {/* Diamond */}
              <Path d="M206 96l4-6h12l4 6-10 14z" />
              <Path d="M206 96h20" />

              {/* Espresso / Lounge Cup */}
              <Path d="M24 176c0-6 5-10 11-10h12a6 6 0 0 1 0 12h-2c-1 8-7 13-14 13-5 0-7-4-7-15z" />
              <Path d="M22 194h24" />

              {/* Privacy Padlock */}
              <Path d="M100 174c0-5 4-9 9-9s9 4 9 9v6H100z" />
              <Rect x={97} y={180} width={24} height={17} rx={4} />
              <Circle cx={109} cy={188} r={2} />

              {/* Sparkle */}
              <Path
                d="M186 172l8 16 14-8-6 18 14 4-14 6 2 14-12-10-12 8 6-14-14-6 14-6z"
                opacity={0.7}
              />

              {/* Sealed Envelope */}
              <Path d="M42 228h24a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6H42a6 6 0 0 1-6-6v-14a6 6 0 0 1 6-6z" />
              <Path d="M37 232l17 11 17-11" />

              {/* Music Note */}
              <Path d="M132 232v18a5 5 0 1 1-4-5v-13l16-4v14a5 5 0 1 1-4-5" />

              {/* Small Heart */}
              <Path d="M214 226c-3-4-9-3-11 2-1 6 6 11 11 15 5-4 12-9 11-15-2-5-8-6-11-2z" />

              {/* Extra Cherry Chat Doodles */}
              <Path d="M155 66c-3-4-9-3-10 2-2 5 5 10 10 13 5-3 11-8 10-13-1-5-7-6-10-2z" />
              <Path d="M150 138h22a6 6 0 0 1 6 6v9a6 6 0 0 1-6 6h-12l-7 6v-6h-3a6 6 0 0 1-6-6v-9a6 6 0 0 1 6-6z" />
              <Path d="M75 202l4 8 8 1-6 5 2 8-8-4-7 5 1-9-7-4 8-2z" />
              <Path d="M151 202l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" />
              <Circle cx={171} cy={112} r={2} fill={strokeColor} />
              <Circle cx={181} cy={112} r={1.4} fill={strokeColor} />
            </G>
          ))
        )}
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  chatBg: {
    backgroundColor: '#F8EEF3',
  },
});
