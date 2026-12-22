declare module "*.css";
declare module "mathsteps" {
    export function solveEquation(expression: string): Array<{
        changeType: string;
        newEquation: { ascii(): string };
    }>;
    export function simplifyExpression(expression: string): Array<{
        changeType: string;
        newEquation: { ascii(): string };
    }>;
}

declare namespace React {
    namespace JSX {
        interface IntrinsicElements {
            "math-field": React.DetailedHTMLProps<
                React.HTMLAttributes<HTMLElement>,
                HTMLElement
            > & {
                "virtual-keyboard-mode"?: string;
                "smart-fence"?: string;
            };
        }
    }
}
