"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.examplesRouter = void 0;
const express_1 = require("express");
const examples_1 = require("../data/examples");
exports.examplesRouter = (0, express_1.Router)();
exports.examplesRouter.get('/', (_req, res) => {
    res.json((0, examples_1.listExamples)());
});
exports.examplesRouter.get('/:id/trace', (req, res) => {
    const trace = (0, examples_1.getExampleTrace)(req.params.id);
    if (!trace) {
        res.status(404).json({ error: 'Example trace not found' });
        return;
    }
    res.json(trace);
});
//# sourceMappingURL=examples.js.map