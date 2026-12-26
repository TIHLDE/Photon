import type { RuleTester } from "oxlint/plugins-dev";

type Rule = Parameters<RuleTester["run"]>[1];
type Visitor = ReturnType<NonNullable<Rule["create"]>>;
type Node = Parameters<NonNullable<Visitor["JSXOpeningElement"]>>[0]["parent"];

const IGNORED_PROPS = new Set(["render", "loading", "error"]);

function containsElement(node: Node | null): boolean {
    if (!node) return false;

    switch (node.type) {
        case "JSXElement":
        case "JSXFragment":
            return true;
        case "JSXExpressionContainer":
        case "ParenthesizedExpression":
        case "TSAsExpression":
        case "TSSatisfiesExpression":
        case "TSNonNullExpression":
            return containsElement(node.expression);
        case "ConditionalExpression":
            return (
                containsElement(node.consequent) ||
                containsElement(node.alternate)
            );
        case "LogicalExpression":
            return containsElement(node.left) || containsElement(node.right);
        case "ArrayExpression":
            return node.elements.some(containsElement);
        case "ObjectExpression":
            return node.properties.some(containsElement);
        case "Property":
            return containsElement(node.value);
        case "SpreadElement":
            return containsElement(node.argument);
        default:
            return false;
    }
}

function partName(element: string, prop: string): string {
    const part = prop.replace(/Slot$/, "");
    return element + part.charAt(0).toUpperCase() + part.slice(1);
}

export const noMultipleJsxProps: Rule = {
    meta: {
        type: "suggestion",
        docs: {
            description:
                "Disallow more than one prop containing React elements on the same element",
            url: "https://github.com/TIHLDE/Photon/blob/main/packages/oxlint-plugin/docs/no-multiple-jsx-props.md",
        },
        messages: {
            multipleJsxProps:
                "<{{element}}> gets React elements through {{count}} props ({{props}}). Pass at most one, and compose the rest as children, e.g. <{{element}}><{{part}}>…</{{part}}></{{element}}>. See packages/oxlint-plugin/docs/no-multiple-jsx-props.md",
        },
        schema: [],
    },
    create(context) {
        return {
            JSXOpeningElement(node) {
                const props: string[] = [];
                for (const attribute of node.attributes) {
                    if (attribute.type !== "JSXAttribute") continue;

                    const name = context.sourceCode.getText(attribute.name);
                    if (IGNORED_PROPS.has(name)) continue;
                    if (containsElement(attribute.value)) props.push(name);
                }

                if (props.length <= 1) return;

                const element = context.sourceCode.getText(node.name);
                const example = props.find((prop) => prop !== "children");
                context.report({
                    node: node.name,
                    messageId: "multipleJsxProps",
                    data: {
                        element,
                        count: props.length,
                        props: props.join(", "),
                        part: partName(element, example ?? "content"),
                    },
                });
            },
        };
    },
};
