// Components available inside lesson MDX without imports.
import { ZofreSays } from '../components/Zofre';
import { Quiz, Blocks, Sort, CodeExplorer, ErrorDecoder, Compare, Tip, Warning, Summary } from './exercises';
import { LocatorLab, Terminal, Animation } from './labs';
import { Steps, Step, SystemCheck, GithubSetup, MyFork, OpenInVSCode, Term, Shot } from './setup';

export const mdxComponents = {
  Zofre: ZofreSays,
  Quiz, Blocks, Sort, CodeExplorer, ErrorDecoder, Compare, Tip, Warning, Summary,
  LocatorLab, Terminal, Animation,
  Steps, Step, SystemCheck, GithubSetup, MyFork, OpenInVSCode, Term, Shot,
};
