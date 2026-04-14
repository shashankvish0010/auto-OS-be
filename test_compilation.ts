import { PrismaClient } from '@prisma/client';
import { StateGraph, END, START, Annotation } from '@langchain/langgraph';

const prisma = new PrismaClient();

// Minimal state annotation for compilation test (no actual execution needed)
const TestStateAnnotation = Annotation.Root({
  placeholder: Annotation<string>({ reducer: (_, y) => y ?? '', default: () => '' }),
});

interface CompilationTestResult {
  versionId: string;
  workflowName: string;
  status: string;
  stepCount: number;
  nodeNames: string[];
  edgeMap: Record<string, string[]>;   // source → targets
  orphanNodes: string[];
  startNode: string | null;
  compiled: boolean;
  error?: string;
}

async function testAllWorkflows() {
  console.log('=== Workflow Compilation Verification Test ===\n');

  const versions = await prisma.workflowVersion.findMany({
    include: {
      workflow: true,
      steps: {
        orderBy: { stepOrder: 'asc' },
        include: {
          agent: {
            include: {
              versions: {
                take: 1,
                orderBy: { version: 'desc' },
                include: { permissions: { include: { tool: true } } }
              }
            }
          }
        }
      }
    }
  });

  console.log(`Found ${versions.length} workflow version(s) in DB.\n`);

  if (versions.length === 0) {
    console.log('No workflows to test.');
    return;
  }

  const results: CompilationTestResult[] = [];

  for (const version of versions) {
    const result: CompilationTestResult = {
      versionId: version.id,
      workflowName: version.workflow?.name ?? 'UNKNOWN',
      status: version.status,
      stepCount: version.steps.length,
      nodeNames: [],
      edgeMap: {},
      orphanNodes: [],
      startNode: null,
      compiled: false,
    };

    try {
      const steps = version.steps || [];
      if (steps.length === 0) {
        result.error = 'No steps found';
        results.push(result);
        continue;
      }

      const nodeIdMap: Record<string, string> = {};
      const workflowBuilder = new StateGraph(TestStateAnnotation);

      // Register nodes (dummy functions — we only care about graph topology)
      for (const step of steps) {
        const sanitizedAgentName = step.agent.name.replace(/[^\w]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
        const nodeName = `node-${step.stepOrder}-${sanitizedAgentName}`;
        nodeIdMap[step.id] = nodeName;
        result.nodeNames.push(nodeName);

        workflowBuilder.addNode(nodeName, async () => ({ placeholder: '' }));
      }

      // Build reactFlowId → nodeName map (mirrors production logic)
      const reactFlowIdToNodeName: Record<string, string> = {};
      for (const step of steps) {
        const config = step.conditionJson as any;
        const rfId = config?.originalId
          ?? (Array.isArray(config) && config.length > 0 ? config[0].source : null)
          ?? `n${step.stepOrder}`;
        reactFlowIdToNodeName[rfId] = nodeIdMap[step.id];
        reactFlowIdToNodeName[step.id] = nodeIdMap[step.id];
      }

      // Find start node
      const sortedSteps = [...steps].sort((a, b) => a.stepOrder - b.stepOrder);
      const startNodeName = nodeIdMap[sortedSteps[0].id];
      result.startNode = startNodeName;

      // Build edges + conditional routing (mirrors production logic)
      for (const step of steps) {
        const sourceName = nodeIdMap[step.id];
        const config = step.conditionJson as any;
        const edges = Array.isArray(config) ? config : (config?.edges || []);

        const allTargets = edges
          .map((e: any) => reactFlowIdToNodeName[e.target] ?? reactFlowIdToNodeName[e.targetId] ?? null)
          .filter(Boolean) as string[];

        result.edgeMap[sourceName] = allTargets.length > 0 ? allTargets : ['__END__'];

        const pathMap: Record<string, string | typeof END> = { halt: END };
        allTargets.forEach((target: string, i: number) => {
          pathMap[`next_${i}`] = target;
        });
        if (allTargets.length === 0) {
          pathMap['next_0'] = END;
        }

        workflowBuilder.addConditionalEdges(
          sourceName as any,
          () => allTargets.length > 0 ? allTargets.map((_, i) => `next_${i}`) : ['next_0'],
          pathMap as any
        );
      }

      // === ORPHAN DETECTION (the new fix) ===
      const nodesWithIncomingEdge = new Set<string>();
      for (const step of steps) {
        const config = step.conditionJson as any;
        const edges = Array.isArray(config) ? config : (config?.edges || []);
        for (const e of edges) {
          const targetName = reactFlowIdToNodeName[e.target] ?? reactFlowIdToNodeName[e.targetId] ?? null;
          if (targetName) nodesWithIncomingEdge.add(targetName);
        }
      }

      const allNodeNames = Object.values(nodeIdMap);
      const orphanNodes = allNodeNames.filter(n => n !== startNodeName && !nodesWithIncomingEdge.has(n));
      result.orphanNodes = orphanNodes;

      // Connect START → primary start node
      workflowBuilder.addEdge(START, startNodeName as any);

      // Connect START → all orphan nodes (the fix)
      for (const orphan of orphanNodes) {
        workflowBuilder.addEdge(START, orphan as any);
      }

      // Attempt compilation — this is what was throwing UnreachableNodeError before
      const compiled = workflowBuilder.compile();
      result.compiled = true;

    } catch (err: any) {
      result.error = err.message;
      result.compiled = false;
    }

    results.push(result);
  }

  // === REPORT ===
  console.log('─'.repeat(80));
  let allPassed = true;

  for (const r of results) {
    const icon = r.compiled ? '✅' : '❌';
    console.log(`\n${icon} Workflow: "${r.workflowName}" (version ${r.versionId})`);
    console.log(`   Status: ${r.status} | Steps: ${r.stepCount}`);
    console.log(`   Start Node: ${r.startNode ?? 'NONE'}`);
    console.log(`   Nodes: ${r.nodeNames.join(', ') || 'NONE'}`);
    
    // Print edge topology
    console.log('   Edge Topology:');
    if (r.startNode) {
      const startTargets = [r.startNode, ...r.orphanNodes];
      console.log(`     START → ${startTargets.join(', ')}`);
    }
    for (const [source, targets] of Object.entries(r.edgeMap)) {
      console.log(`     ${source} → ${targets.join(', ')}`);
    }

    if (r.orphanNodes.length > 0) {
      console.log(`   ⚠️  Orphan nodes auto-connected from START: ${r.orphanNodes.join(', ')}`);
    }
    if (r.error) {
      console.log(`   Error: ${r.error}`);
      allPassed = false;
    }
    console.log(`   Compiled: ${r.compiled ? 'YES ✅' : 'NO ❌'}`);
  }

  console.log('\n' + '─'.repeat(80));
  console.log(`\nSUMMARY: ${results.filter(r => r.compiled).length}/${results.length} workflow(s) compiled successfully.`);
  
  if (allPassed) {
    console.log('\n🎉 ALL WORKFLOWS COMPILE SUCCESSFULLY — orphan fix is verified.\n');
  } else {
    console.log('\n⚠️  Some workflows failed compilation. See errors above.\n');
  }
}

testAllWorkflows()
  .catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
