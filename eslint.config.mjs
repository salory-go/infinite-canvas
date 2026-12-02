import tseslint from "typescript-eslint";

export default [{
    files: ["packages/shared/src/**/*.ts"],
    languageOptions: { parser: tseslint.parser },
    rules: {
        "no-restricted-imports": ["error", { patterns: [{ group: ["../..", "../../**"], message: "shared 相对导入不能跨出 src。" }, { regex: "^(?!\\.{1,2}/|zod$|semver$)", message: "shared 只能依赖内部纯数据模块、Zod 和 SemVer。" }] }],
        "no-restricted-globals": ["error", "window", "document", "navigator", "localStorage", "indexedDB", "fetch", "process", "Buffer", "crypto", "globalThis", "global", "self"],
        "no-restricted-syntax": ["error", { selector: "ImportExpression", message: "shared 不使用动态运行环境导入。" }, { selector: "CallExpression[callee.name='require']", message: "shared 不加载 CommonJS 运行环境模块。" }],
    },
}];
