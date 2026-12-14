import type { ColorValue } from "react-native";
import Svg, { Path } from "react-native-svg";
import { withUniwind } from "uniwind";

const ThemedPath = withUniwind(Path);

export function T3Wordmark(props: {
  readonly height: number;
  readonly color?: ColorValue;
  readonly colorClassName?: string;
}) {
  const aspectRatio = 372 / 408;
  return (
    <Svg
      accessibilityLabel="c4code"
      height={props.height}
      width={props.height * aspectRatio}
      viewBox="0 0 372 408"
    >
      <ThemedPath
        fillRule="evenodd"
        d="M113 0H320Q327 0 332 5L367 40Q372 45 372 52V74Q372 86 360 86H156Q150 86 146 90L96 140Q92 144 92 151V261Q92 268 96 272L146 322Q150 326 156 326H360Q372 326 372 338V359Q372 366 367 371L335 403Q330 408 323 408H109Q102 408 97 403L5 311Q0 306 0 299V113Q0 106 5 101L101 5Q106 0 113 0ZM268 106H321Q331 106 331 116V220H361Q371 220 371 230V261Q371 271 361 271H331V300Q331 310 321 310H287Q277 310 277 300V271H156Q146 271 146 261V229Q146 224 150 220L260 110Q264 106 268 106ZM277 156L210 224H277Z"
        color={props.color}
        colorClassName={props.colorClassName}
        fill="currentColor"
      />
    </Svg>
  );
}
