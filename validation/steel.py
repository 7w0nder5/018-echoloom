"""Convert only the identified public dataset. Do not redistribute the source."""
from pathlib import Path
import sys
import hashlib
import numpy as np
from scipy.io import loadmat

digest = '84a0ef0a614a2673058ebf87e7b983c52e562fa4f2bdea51eecde370bbca8fb5'
source = Path(sys.argv[1])
if hashlib.sha256(source.read_bytes()).hexdigest() != digest:
    raise ValueError('Source digest mismatch')
d = loadmat(source, simplify_cells=True)['exp_data']
n = 18
np.testing.assert_array_equal(d['tx'], np.repeat(np.arange(1,n+1),n))
np.testing.assert_array_equal(d['rx'], np.tile(np.arange(1,n+1),n))
np.testing.assert_allclose(d['time'], np.arange(3000)*1e-8, atol=1e-15)
np.testing.assert_allclose(d['array']['el_xc'], (np.arange(n)-8.5)*0.0015)
np.testing.assert_equal(d['material']['vel_spherical_harmonic_coeffs'],5850)
np.testing.assert_equal(d['array']['centre_freq'],5e6)
np.testing.assert_equal(d['time_data'].shape,(3000,n*n))
header = ['time_us']+[f'T{i}R{j}' for i in range(n) for j in range(n)]
np.savetxt(sys.argv[2], np.column_stack((d['time']*1e6,d['time_data'])),
           delimiter=',', header=','.join(header), comments='', fmt='%.12g')
