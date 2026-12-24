// The disc golf courses that start in this tile, as they look (the holes are in games.json, the
// drawing is the client's: apps/client/src/discgolf/course/). Sources and guesses: refs.md.
import type { CourseFile } from '../../../apps/client/src/discgolf/course/courses.ts';

const ob = 'Om du kastar OB tas discen in där den passerade OB-gränsen. Ett pliktkast påförs hålresultatet. OB-gränsen definieras av stolpar.';

export const courses: CourseFile['courses'] = [
    {
        // the 9-hole course (2021); its board beside tee 1, west of the path (the club map's i)
        board: 'discgolf9', title: 'Älmhult Discgolfpark', sign: ['Älmhult Junior', 'DiscGolfPark'],
        at: [537.4, 687.1], map: { x0: 445, x1: 685, z0: 620, z1: 980 },
        parking: [524.7, 906.1],                          // "Parkering finns vid hål 5"
    },
    {
        // the 18-hole course (2007); its board beside the club's information board, by tee 1
        board: 'discgolf18', title: 'Älmhult Discgolfpark', sign: ['Älmhult', 'DiscGolfPark'],
        at: [549.55, 666.5], map: { x0: 440, x1: 950, z0: 94, z1: 849 },
        timber: true,
        benches: [
            { id: 'dg3', p: [735, 688.4], a: -1.7 },
            { id: 'dg6', p: [670.9, 781.2], a: 2.77 },
            { id: 'dg9', p: [735.4, 588.3], a: -2.1 },
        ],
        details: {
            1: { width: 14 },
            2: { left: true },
            3: { left: true, width: 9 },
            4: { width: 12 },
            5: { width: 13 },
            6: { left: true, width: 10 },
            7: { left: true, extra: [
                { at: [578.7, 722.4], length: 64, left: true },
                { at: [632.8, 718.9], length: 10, drop: true, left: true },
            ] },
            8: { width: 9 },
            9: { extra: [
                { at: [742.7, 579.9], length: 85 },
                { at: [751, 557.3], length: 59, drop: true, left: true },
            ] },
        },
        // Warnings on the real signs. The game does not referee mandatories or these OB lines.
        notes: {
            1: 'Visa hänsyn till andra i parken', 2: 'Korsande fairway! Vänta tills den är fri',
            3: 'Var varsam med naturen och andra parkbesökare.',
            4: ob,
            7: 'Missad mandatory: DZ 1, ett pliktkast. OB från tee eller DZ 1: DZ 2, ett pliktkast. Sedan vanliga OB-regler.',
            8: ob,
            9: 'Vid missat mandatory spelas nästa kast från DZ. Ett pliktkast påförs hålresultatet.',
            16: 'Var varsam med naturen', 18: 'Välkommen åter!',
        },
        // Crown peaks (Laserdata skog, © Lantmäteriet, processed, CC BY 4.0).
        // Trunk centres, species and radii estimated. See refs.md.
        trees: [
            // 1
            [652.5, 659.5, 18.9, 2.6, 'birch'],
            // 2
            [666.5, 721.5, 27.1, 3.7, 'pine'],
            // 3
            [700.5, 739.5, 26.6, 3.6, 'pine'],
            [702.5, 731.5, 25.0, 3.4, 'pine'],
            [712.5, 712.5, 27.5, 3.7, 'pine'],
            [714.5, 728.5, 27.3, 3.7, 'pine'],
            [718.5, 701.5, 27.4, 3.7, 'pine'],
            [720.5, 711.5, 29.6, 4.0, 'pine'],
            // 4
            [661.5, 757.5, 23.9, 3.2, 'spruce'],
            [669.5, 762.5, 23.0, 3.1, 'spruce'],
            [674.5, 767.5, 21.9, 3.0, 'spruce'],
            [679.5, 760.5, 23.5, 3.2, 'spruce'],
            [701.5, 770.5, 23.6, 3.2, 'spruce'],
            [704.5, 780.5, 20.3, 2.7, 'spruce'],
            [711.5, 785.5, 19.0, 2.6, 'birch'],
            [732.5, 788.5, 21.7, 2.9, 'spruce'],
            [750.5, 798.5, 23.9, 3.2, 'spruce'],
            // 5
            [626.5, 795.5, 23.4, 3.2, 'spruce'],
            [638.5, 802.5, 25.0, 3.4, 'pine'],
            [665.5, 808.5, 21.8, 2.9, 'spruce'],
            [686.5, 810.5, 19.1, 2.6, 'birch'],
            [727.5, 816.5, 24.2, 3.3, 'pine'],
            [736.5, 825.5, 24.1, 3.3, 'pine'],
            [761.5, 828.5, 21.8, 2.9, 'spruce'],
            // 6
            [616.5, 743.5, 26.7, 3.6, 'pine'],
            [641.5, 758.5, 21.0, 2.8, 'spruce'],
            [654.5, 763.5, 23.1, 3.1, 'spruce'],
            [659.5, 768.5, 25.0, 3.4, 'pine'],
            // 7
            [571.5, 732.5, 25.0, 3.4, 'pine'],
            [621.5, 729.5, 26.6, 3.6, 'pine'],
            [628.5, 725.5, 25.1, 3.4, 'pine'],
            // 8
            [648.5, 732.5, 24.6, 3.3, 'pine'],
            [651.5, 725.5, 24.9, 3.4, 'pine'],
            [681.5, 688.5, 22.8, 3.1, 'spruce'],
            [691.5, 679.5, 24.8, 3.3, 'pine'],
            [691.5, 689.5, 25.8, 3.5, 'pine'],
            [702.5, 673.5, 25.7, 3.5, 'pine'],
            [702.5, 681.5, 24.6, 3.3, 'pine'],
            [709.5, 675.5, 24.3, 3.3, 'pine'],
            // 9
            [738.5, 568.5, 20.5, 2.8, 'spruce'],
            [753.5, 541.5, 25.0, 3.4, 'pine'],
            [761.5, 537.5, 27.5, 3.7, 'pine'],
            [762.5, 516.5, 26.2, 3.5, 'pine'],
            [764.5, 527.5, 28.5, 3.8, 'pine'],
        ],
    },
];

/** Lamps along the paths of the park round the courses: the main dirt path both are laid along, the
 *  footway from the east, and the paths between them. */
export const lit = ['w299120688', 'w553030145', 'w395180058', 'w395180051', 'w395180042', 'w802866052'];
